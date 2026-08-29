const sharp = require('sharp');
const path = require('path');
const config = require('../config');
const heicService = require('./heicService');
const { createCanvas, Image } = require('canvas');
let tf;
let blazeface;
let blazefaceModel = null;

class ValidationService {
  constructor() {
    this.initBlazeFaceModel();
  }

  async initBlazeFaceModel() {
    try {
      tf = require('@tensorflow/tfjs');
      require('@tensorflow/tfjs-backend-cpu');
      await tf.ready();
      blazeface = require('@tensorflow-models/blazeface');
      console.log('[ValidationService] Loading BlazeFace AI model...');
      blazefaceModel = await blazeface.load();
      console.log('[ValidationService] BlazeFace AI model loaded successfully.');
    } catch (err) {
      console.error('[ValidationService] Error loading BlazeFace model:', err.message);
    }
  }

  /**
   * Main validation engine pipeline
   */
  async validateImage({ buffer, originalName, mimeType, existingHashes = [] }) {
    let processBuffer = buffer;
    let formatName = path.extname(originalName).replace('.', '').toLowerCase();

    // 1. Format & Magic Bytes check
    const isHeic = heicService.isHeicBuffer(buffer) || heicService.isHeicFile(originalName, mimeType);

    if (isHeic) {
      formatName = 'heic';
      console.log(`[ValidationService] Converting HEIC image (${originalName}) to JPEG...`);
      try {
        processBuffer = await heicService.convertToJpeg(buffer);
      } catch (err) {
        return {
          isValid: false,
          rejectionReason: `Failed to convert HEIC image: ${err.message}`,
          format: 'heic'
        };
      }
    }

    // Inspect image metadata using sharp
    let metadata;
    try {
      metadata = await sharp(processBuffer).metadata();
    } catch (err) {
      return {
        isValid: false,
        rejectionReason: `Corrupted or invalid image file structure: ${err.message}`,
        format: formatName
      };
    }

    const detectedFormat = (metadata.format || formatName).toLowerCase();
    const validFormats = ['jpeg', 'jpg', 'png', 'heic', 'heif'];

    if (!validFormats.includes(detectedFormat) && !isHeic) {
      return {
        isValid: false,
        rejectionReason: `Unsupported file format: .${detectedFormat || formatName}. Only JPG, PNG, and HEIC are permitted.`,
        format: detectedFormat || formatName
      };
    }

    // 2. Resolution and File Size check
    const width = metadata.width || 0;
    const height = metadata.height || 0;
    const fileSizeBytes = buffer.length;

    if (fileSizeBytes < config.validation.minFileSizeBytes) {
      return {
        isValid: false,
        rejectionReason: `File size too small (${(fileSizeBytes / 1024).toFixed(1)} KB). Minimum ${(config.validation.minFileSizeBytes / 1024).toFixed(1)} KB required.`,
        width, height, fileSizeBytes, format: detectedFormat
      };
    }

    if (width < config.validation.minWidth || height < config.validation.minHeight) {
      return {
        isValid: false,
        rejectionReason: `Image resolution too small (${width}x${height}px). Minimum ${config.validation.minWidth}x${config.validation.minHeight}px required.`,
        width, height, fileSizeBytes, format: detectedFormat
      };
    }

    // 3. Blur Detection (Laplacian Variance)
    const blurScore = await this.calculateLaplacianVariance(processBuffer);
    if (blurScore < config.validation.blurThreshold) {
      return {
        isValid: false,
        rejectionReason: `Image is too blurry (Blur variance score ${blurScore.toFixed(1)} is below threshold ${config.validation.blurThreshold}).`,
        blurScore, width, height, fileSizeBytes, format: detectedFormat
      };
    }

    // 4. Perceptual Similarity (dHash & Hamming distance)
    const perceptualHash = await this.calculateDHash(processBuffer);
    for (const existing of existingHashes) {
      if (existing.hash) {
        const distance = this.calculateHammingDistance(perceptualHash, existing.hash);
        if (distance <= config.validation.similarityThreshold) {
          return {
            isValid: false,
            rejectionReason: `Image is too similar to an existing uploaded image (Hamming distance ${distance} bits <= ${config.validation.similarityThreshold} bits threshold).`,
            perceptualHash, blurScore, width, height, fileSizeBytes, format: detectedFormat
          };
        }
      }
    }

    // 5 & 6. Face Detection (Face count & Face size)
    const faceAnalysis = await this.detectFaces(processBuffer, width, height);

    if (faceAnalysis.faceCount > 1) {
      return {
        isValid: false,
        rejectionReason: `Multiple faces detected in the image (${faceAnalysis.faceCount} faces found). Only single face images are allowed.`,
        faceCount: faceAnalysis.faceCount,
        faceAreaRatio: faceAnalysis.maxFaceAreaRatio,
        perceptualHash, blurScore, width, height, fileSizeBytes, format: detectedFormat
      };
    }

    if (faceAnalysis.faceCount === 1) {
      if (faceAnalysis.maxFaceAreaRatio < config.validation.minFaceAreaRatio ||
          faceAnalysis.maxFaceHeightRatio < config.validation.minFaceHeightRatio) {
        return {
          isValid: false,
          rejectionReason: `Detected face is too small (${(faceAnalysis.maxFaceAreaRatio * 100).toFixed(1)}% area ratio). Minimum ${(config.validation.minFaceAreaRatio * 100).toFixed(1)}% required.`,
          faceCount: 1,
          faceAreaRatio: faceAnalysis.maxFaceAreaRatio,
          perceptualHash, blurScore, width, height, fileSizeBytes, format: detectedFormat
        };
      }
    }

    // Image passed all 6 validation checks!
    return {
      isValid: true,
      processedBuffer: processBuffer,
      width,
      height,
      fileSizeBytes,
      format: detectedFormat,
      blurScore,
      perceptualHash,
      faceCount: faceAnalysis.faceCount,
      faceAreaRatio: faceAnalysis.maxFaceAreaRatio
    };
  }

  /**
   * Calculate Laplacian Operator Variance on Grayscale Pixels for Blur Detection
   */
  async calculateLaplacianVariance(buffer) {
    try {
      const { data, info } = await sharp(buffer)
        .resize({ width: 400, height: 400, fit: 'inside' })
        .grayscale()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const w = info.width;
      const h = info.height;
      const laplacianValues = [];

      // 3x3 Laplacian Kernel: [[0, 1, 0], [1, -4, 1], [0, 1, 0]]
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = y * w + x;
          const center = data[idx];
          const top = data[(y - 1) * w + x];
          const bottom = data[(y + 1) * w + x];
          const left = data[y * w + (x - 1)];
          const right = data[y * w + (x + 1)];

          const lap = Math.abs(top + bottom + left + right - 4 * center);
          laplacianValues.push(lap);
        }
      }

      if (laplacianValues.length === 0) return 200.0;

      // Calculate variance
      const mean = laplacianValues.reduce((sum, val) => sum + val, 0) / laplacianValues.length;
      const variance = laplacianValues.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / laplacianValues.length;

      return variance;
    } catch (err) {
      console.error('[ValidationService] Blur calculation error:', err.message);
      return 200.0; // Fallback default safe value
    }
  }

  /**
   * Calculate 64-bit dHash (Difference Hash) for Image Similarity Comparison
   */
  async calculateDHash(buffer) {
    try {
      // Resize to 9x8 grayscale
      const { data } = await sharp(buffer)
        .resize(9, 8, { fit: 'fill' })
        .grayscale()
        .raw()
        .toBuffer({ resolveWithObject: true });

      let binaryHash = '';
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
          const leftPixel = data[row * 9 + col];
          const rightPixel = data[row * 9 + col + 1];
          binaryHash += leftPixel > rightPixel ? '1' : '0';
        }
      }

      // Convert 64-bit binary to 16-character hex
      let hexHash = '';
      for (let i = 0; i < 64; i += 4) {
        const nibble = binaryHash.substring(i, i + 4);
        hexHash += parseInt(nibble, 2).toString(16);
      }

      return hexHash;
    } catch (err) {
      console.error('[ValidationService] dHash calculation error:', err.message);
      return '0000000000000000';
    }
  }

  /**
   * Calculate Hamming Distance between two 16-character Hex Hashes
   */
  calculateHammingDistance(hex1, hex2) {
    if (!hex1 || !hex2 || hex1.length !== hex2.length) return 64;

    let distance = 0;
    for (let i = 0; i < hex1.length; i++) {
      const n1 = parseInt(hex1[i], 16);
      const n2 = parseInt(hex2[i], 16);
      let val = n1 ^ n2;

      while (val > 0) {
        distance += val & 1;
        val >>= 1;
      }
    }
    return distance;
  }

  /**
   * Detect faces using BlazeFace AI model
   */
  async detectFaces(buffer, width, height) {
    try {
      if (!blazefaceModel) {
        console.log('[ValidationService] BlazeFace model not initialized yet. Trying to reload...');
        await this.initBlazeFaceModel();
      }

      if (!blazefaceModel) {
        // Safe fallback if model loading fails
        return { faceCount: 0, maxFaceAreaRatio: 0, maxFaceHeightRatio: 0 };
      }

      const img = new Image();
      img.src = buffer;

      const canvas = createCanvas(img.width, img.height);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);

      const tensor = tf.browser.fromPixels(canvas);
      const predictions = await blazefaceModel.estimateFaces(tensor, false);
      tensor.dispose();

      const faceCount = predictions.length;
      let maxFaceAreaRatio = 0;
      let maxFaceHeightRatio = 0;

      for (const pred of predictions) {
        const topLeft = pred.topLeft;
        const bottomRight = pred.bottomRight;

        const faceW = bottomRight[0] - topLeft[0];
        const faceH = bottomRight[1] - topLeft[1];
        const faceArea = faceW * faceH;

        const imageArea = width * height;
        const areaRatio = imageArea > 0 ? faceArea / imageArea : 0;
        const heightRatio = height > 0 ? faceH / height : 0;

        if (areaRatio > maxFaceAreaRatio) maxFaceAreaRatio = areaRatio;
        if (heightRatio > maxFaceHeightRatio) maxFaceHeightRatio = heightRatio;
      }

      return {
        faceCount,
        maxFaceAreaRatio,
        maxFaceHeightRatio
      };
    } catch (err) {
      console.error('[ValidationService] Face detection error:', err.message);
      return { faceCount: 0, maxFaceAreaRatio: 0, maxFaceHeightRatio: 0 };
    }
  }
}

module.exports = new ValidationService();
