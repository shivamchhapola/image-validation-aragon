const sharp = require('sharp');
const validationService = require('../src/services/validationService');
const { initDbSchema } = require('../src/db/connection');

async function runTests() {
  console.log('=======================================================');
  console.log('  🧪 Running Aragon Image Validation System Test Suite');
  console.log('=======================================================');

  let passed = 0;
  let failed = 0;

  try {
    await initDbSchema();
  } catch (err) {
    console.error('Failed to initialize database for test runner:', err.message);
  }

  const assert = (condition, testName, message) => {
    if (condition) {
      console.log(`  ✅ [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${testName}: ${message}`);
      failed++;
    }
  };

  // Helper to generate a raw uncompressed noise buffer guarantees > 5KB file size
  const createNoiseBuffer = async (width, height, isSharp = true) => {
    const channels = 3;
    const buffer = Buffer.alloc(width * height * channels);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * channels;
        if (isSharp) {
          // High frequency sharp noise / checkerboard
          buffer[idx] = (x * 37 + y * 19) % 256;     // R
          buffer[idx + 1] = (x * 59 + y * 31) % 256; // G
          buffer[idx + 2] = (x * 83 + y * 47) % 256; // B
        } else {
          // Smooth slow gradient -> large file size (> 10KB), but very low blur variance (< 10)
          buffer[idx] = Math.floor((x / width) * 255);
          buffer[idx + 1] = Math.floor((y / height) * 255);
          buffer[idx + 2] = Math.floor(((x + y) / (width + height)) * 255);
        }
      }
    }

    return await sharp(buffer, {
      raw: { width, height, channels }
    })
      .png({ compressionLevel: 0 }) // Uncompressed PNG guarantees large file size (> 50KB)
      .toBuffer();
  };

  // 1. Test Small Resolution Rejection (< 300x300)
  try {
    // 150x150 uncompressed noise image (> 5KB)
    const smallBuffer = await createNoiseBuffer(150, 150, true);

    const res = await validationService.validateImage({
      buffer: smallBuffer,
      originalName: 'tiny_noise.png',
      mimeType: 'image/png'
    });

    assert(
      !res.isValid && res.rejectionReason.includes('resolution too small'),
      'Rule 1: Reject small resolution image (< 300x300px)',
      `Expected resolution rejection, got: ${res.rejectionReason}`
    );
  } catch (err) {
    assert(false, 'Rule 1: Reject small resolution image', err.message);
  }

  // 2. Test Invalid Format Rejection (.txt)
  try {
    const textBuffer = Buffer.from('This is a plain text file, not an image file');
    const res = await validationService.validateImage({
      buffer: textBuffer,
      originalName: 'document.txt',
      mimeType: 'text/plain'
    });

    assert(
      !res.isValid && (res.rejectionReason.includes('Corrupted') || res.rejectionReason.includes('Unsupported')),
      'Rule 2: Reject invalid file format (.txt)',
      `Expected invalid format error, got: ${res.rejectionReason}`
    );
  } catch (err) {
    assert(false, 'Rule 2: Reject invalid file format', err.message);
  }

  // 3. Test Valid High-Quality Image Acceptance
  try {
    // 500x500 sharp high-contrast image
    const validBuffer = await createNoiseBuffer(500, 500, true);

    const res = await validationService.validateImage({
      buffer: validBuffer,
      originalName: 'valid_highres.png',
      mimeType: 'image/png'
    });

    assert(
      res.isValid,
      'Acceptance: Valid sharp image passes validation pipeline',
      `Expected valid, got rejection: ${res.rejectionReason}`
    );
  } catch (err) {
    assert(false, 'Acceptance: Valid sharp image', err.message);
  }

  // 4. Test Blurry Image Rejection
  try {
    // 500x500 smooth gradient image -> > 50KB PNG, low blur variance score (< 10)
    const blurBuffer = await createNoiseBuffer(500, 500, false);

    const res = await validationService.validateImage({
      buffer: blurBuffer,
      originalName: 'blurry_gradient.png',
      mimeType: 'image/png'
    });

    assert(
      !res.isValid && res.rejectionReason.includes('blurry'),
      'Rule 4: Reject blurry image (Laplacian variance below threshold)',
      `Expected blur rejection, got: ${res.rejectionReason}`
    );
  } catch (err) {
    assert(false, 'Rule 4: Reject blurry image', err.message);
  }

  // 5. Test Duplicate Image Similarity Rejection (dHash)
  try {
    const baseBuffer = await createNoiseBuffer(500, 500, true);
    const hash1 = await validationService.calculateDHash(baseBuffer);

    const res = await validationService.validateImage({
      buffer: baseBuffer,
      originalName: 'duplicate_copy.png',
      mimeType: 'image/png',
      existingHashes: [{ id: 'existing-1', hash: hash1 }]
    });

    assert(
      !res.isValid && res.rejectionReason.includes('too similar'),
      'Rule 3: Reject duplicate image (dHash Hamming distance <= 8)',
      `Expected duplicate rejection, got: ${res.rejectionReason}`
    );
  } catch (err) {
    assert(false, 'Rule 3: Reject duplicate image', err.message);
  }

  console.log('=======================================================');
  console.log(`  📊 Test Summary: ${passed} Passed, ${failed} Failed`);
  console.log('=======================================================');

  process.exit(failed > 0 ? 1 : 0);
}

runTests();
