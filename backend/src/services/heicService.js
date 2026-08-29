const heicConvert = require('heic-convert');
const sharp = require('sharp');
const path = require('path');

class HeicService {
  /**
   * Check if a buffer is a HEIC/HEIF image by checking magic bytes
   */
  isHeicBuffer(buffer) {
    if (!buffer || buffer.length < 12) return false;
    
    // HEIC files typically have 'ftyp' at offset 4 and 'heic', 'heix', 'hevc', 'mif1', 'msf1' at offset 8
    const ftyp = buffer.toString('ascii', 4, 8);
    if (ftyp === 'ftyp') {
      const brand = buffer.toString('ascii', 8, 12).toLowerCase();
      return ['heic', 'heix', 'hevc', 'mif1', 'msf1', 'heim', 'heis'].includes(brand);
    }
    return false;
  }

  /**
   * Check by extension or mime type
   */
  isHeicFile(filename = '', mimeType = '') {
    const ext = path.extname(filename).toLowerCase();
    const mime = mimeType.toLowerCase();
    return ext === '.heic' || ext === '.heif' || mime === 'image/heic' || mime === 'image/heif';
  }

  /**
   * Convert HEIC buffer to JPEG format
   */
  async convertToJpeg(inputBuffer) {
    try {
      // First try sharp directly if it supports libheif natively
      try {
        const jpegBuffer = await sharp(inputBuffer)
          .jpeg({ quality: 90 })
          .toBuffer();
        return jpegBuffer;
      } catch (sharpError) {
        // Fallback to pure WASM heic-convert
        const jpegArrayBuffer = await heicConvert({
          buffer: inputBuffer,
          format: 'JPEG',
          quality: 0.9
        });
        return Buffer.from(jpegArrayBuffer);
      }
    } catch (error) {
      throw new Error(`Failed to convert HEIC image: ${error.message}`);
    }
  }
}

module.exports = new HeicService();
