/**
 * Generate test variants from the user's 10 images to cover all 6 validation rules.
 * 
 * Output goes to test_images/generated/ folder.
 * 
 * Test cases:
 * 1. GOOD images (should ACCEPT) — use 1.jpg, 2.jpg, 3.jpg as-is (clear, >300x300)
 * 2. Too small resolution — shrink 4.jpg to 100x100
 * 3. Too small file size — compress 5.jpg to < 5KB
 * 4. Invalid format — create a .gif from 6.jpg 
 * 5. Blurry image — apply heavy Gaussian blur to 7.jpg
 * 6. Duplicate image — copy 1.jpg exactly (will match perceptual hash)
 * 7. Multiple faces — composite 1.jpg and 2.jpg side by side
 * 8. Face too small — place 3.jpg face tiny on a large canvas
 */

const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const INPUT_DIR = path.join(__dirname, '../../test_images');
const OUTPUT_DIR = path.join(__dirname, '../../test_images/generated');

async function generate() {
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  console.log('Generating test image variants...\n');

  // --- GOOD images (should ACCEPT) ---
  // 1.jpg (399x501), 2.jpg (400x498), 4.jpg (393x500) are all good
  fs.copyFileSync(path.join(INPUT_DIR, '1.jpg'), path.join(OUTPUT_DIR, 'GOOD_clear_portrait_1.jpg'));
  console.log('✅ GOOD_clear_portrait_1.jpg — should ACCEPT');

  fs.copyFileSync(path.join(INPUT_DIR, '2.jpg'), path.join(OUTPUT_DIR, 'GOOD_clear_portrait_2.jpg'));
  console.log('✅ GOOD_clear_portrait_2.jpg — should ACCEPT');

  fs.copyFileSync(path.join(INPUT_DIR, '4.jpg'), path.join(OUTPUT_DIR, 'GOOD_clear_portrait_3.jpg'));
  console.log('✅ GOOD_clear_portrait_3.jpg — should ACCEPT');

  // --- Rule 1: Too small resolution (< 300x300) ---
  await sharp(path.join(INPUT_DIR, '5.jpg'))
    .resize(100, 100, { fit: 'cover' })
    .jpeg({ quality: 90 })
    .toFile(path.join(OUTPUT_DIR, 'BAD_too_small_resolution.jpg'));
  console.log('❌ BAD_too_small_resolution.jpg — Rule 1: 100x100px (min 300x300)');

  // --- Rule 1b: Too small file size (< 5KB) ---
  await sharp(path.join(INPUT_DIR, '6.jpg'))
    .resize(310, 310, { fit: 'cover' })
    .jpeg({ quality: 1 })
    .toFile(path.join(OUTPUT_DIR, 'BAD_too_small_filesize.jpg'));
  // Check if it's actually < 5KB, if not, make it smaller
  const smallStat = fs.statSync(path.join(OUTPUT_DIR, 'BAD_too_small_filesize.jpg'));
  if (smallStat.size >= 5120) {
    await sharp(path.join(INPUT_DIR, '6.jpg'))
      .resize(305, 305, { fit: 'cover' })
      .jpeg({ quality: 1, chromaSubsampling: '4:2:0' })
      .toFile(path.join(OUTPUT_DIR, 'BAD_too_small_filesize.jpg'));
  }
  console.log('❌ BAD_too_small_filesize.jpg — Rule 1: File size < 5 KB');

  // --- Rule 2: Invalid format (.txt pretending to be image) ---
  fs.writeFileSync(
    path.join(OUTPUT_DIR, 'BAD_invalid_format.txt'),
    'This is not an image file. It is plain text and should be rejected by the validator.'
  );
  console.log('❌ BAD_invalid_format.txt — Rule 2: Not JPG/PNG/HEIC');

  // --- Rule 3: Duplicate (exact copy of 1.jpg → same perceptual hash) ---
  fs.copyFileSync(path.join(INPUT_DIR, '1.jpg'), path.join(OUTPUT_DIR, 'BAD_duplicate_of_portrait_1.jpg'));
  console.log('❌ BAD_duplicate_of_portrait_1.jpg — Rule 3: Same as GOOD_clear_portrait_1 (upload AFTER the good one)');

  // --- Rule 4: Blurry image ---
  await sharp(path.join(INPUT_DIR, '7.jpg'))
    .blur(15)
    .jpeg({ quality: 85 })
    .toFile(path.join(OUTPUT_DIR, 'BAD_blurry_image.jpg'));
  console.log('❌ BAD_blurry_image.jpg — Rule 4: Heavy Gaussian blur applied');

  // --- Rule 5: Face too small (tiny face on huge canvas) ---
  const faceImg = await sharp(path.join(INPUT_DIR, '3.jpg'))
    .resize(60, 80, { fit: 'cover' })
    .toBuffer();

  await sharp({
    create: { width: 800, height: 800, channels: 3, background: { r: 30, g: 30, b: 30 } }
  })
    .composite([{ input: faceImg, top: 360, left: 370 }])
    .jpeg({ quality: 90 })
    .toFile(path.join(OUTPUT_DIR, 'BAD_face_too_small.jpg'));
  console.log('❌ BAD_face_too_small.jpg — Rule 5: Tiny face on large 800x800 canvas');

  // --- Rule 6: Multiple faces (two portraits side by side) ---
  const face1 = await sharp(path.join(INPUT_DIR, '1.jpg'))
    .resize(300, 400, { fit: 'cover' })
    .toBuffer();
  const face2 = await sharp(path.join(INPUT_DIR, '2.jpg'))
    .resize(300, 400, { fit: 'cover' })
    .toBuffer();

  await sharp({
    create: { width: 600, height: 400, channels: 3, background: { r: 20, g: 20, b: 20 } }
  })
    .composite([
      { input: face1, top: 0, left: 0 },
      { input: face2, top: 0, left: 300 }
    ])
    .jpeg({ quality: 90 })
    .toFile(path.join(OUTPUT_DIR, 'BAD_multiple_faces.jpg'));
  console.log('❌ BAD_multiple_faces.jpg — Rule 6: Two faces composited side by side');

  console.log('\n=======================================================');
  console.log(`  ✨ Generated ${fs.readdirSync(OUTPUT_DIR).length} test images in test_images/generated/`);
  console.log('=======================================================');
  console.log('\nUpload order for testing:');
  console.log('  1. Upload the 3 GOOD images first (they should all ACCEPT)');
  console.log('  2. Then upload BAD_duplicate_of_portrait_1.jpg (triggers Rule 3: duplicate)');
  console.log('  3. Upload the remaining BAD images in any order');
}

generate().catch(err => console.error('Error:', err));
