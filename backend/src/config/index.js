const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

module.exports = {
  port: process.env.PORT || 5000,
  env: process.env.NODE_ENV || 'development',
  
  // Database Configuration (Supabase PostgreSQL)
  databaseUrl: process.env.DATABASE_URL,
  dbDataDir: process.env.DB_DATA_DIR || path.join(__dirname, '../../.data/pglite'),

  // Supabase Storage Configuration
  storage: {
    region: process.env.SUPABASE_STORAGE_REGION || 'us-east-1',
    bucket: process.env.SUPABASE_STORAGE_BUCKET || 'aragon-images',
    accessKeyId: process.env.SUPABASE_STORAGE_ACCESS_KEY,
    secretAccessKey: process.env.SUPABASE_STORAGE_SECRET_KEY,
    endpoint: process.env.SUPABASE_STORAGE_ENDPOINT,
    localStorageDir: path.join(__dirname, '../../storage/uploads')
  },

  // Image Validation Thresholds
  validation: {
    minWidth: parseInt(process.env.MIN_IMAGE_WIDTH || '300', 10),
    minHeight: parseInt(process.env.MIN_IMAGE_HEIGHT || '300', 10),
    minFileSizeBytes: parseInt(process.env.MIN_FILE_SIZE_BYTES || '5120', 10), // 5 KB
    maxFileSizeBytes: parseInt(process.env.MAX_FILE_SIZE_BYTES || '20971520', 10), // 20 MB
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/heic', 'image/heif'],
    allowedExtensions: ['.jpg', '.jpeg', '.png', '.heic'],
    
    // Blur detection threshold (Variance of Laplacian)
    blurThreshold: parseFloat(process.env.BLUR_THRESHOLD || '100.0'),
    
    // Perceptual similarity threshold (Max bit Hamming distance allowed for duplicate detection out of 64)
    similarityThreshold: parseInt(process.env.SIMILARITY_THRESHOLD || '8', 10),

    // Face detection thresholds
    minFaceAreaRatio: parseFloat(process.env.MIN_FACE_AREA_RATIO || '0.04'), // 4% of total image area
    minFaceHeightRatio: parseFloat(process.env.MIN_FACE_HEIGHT_RATIO || '0.12') // 12% of image height
  }
};
