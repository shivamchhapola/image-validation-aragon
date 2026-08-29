const express = require('express');
const multer = require('multer');
const imageController = require('../controllers/imageController');

const router = express.Router();

// Memory storage for fast buffer processing in worker queue
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024 // 25 MB max
  }
});

// Real-time Event Stream
router.get('/events', (req, res) => imageController.subscribeEvents(req, res));

// Image Operations
router.post('/upload', upload.array('images', 20), (req, res) => imageController.uploadImages(req, res));
router.get('/stats', (req, res) => imageController.getStats(req, res));
router.get('/', (req, res) => imageController.getImages(req, res));
router.get('/:id', (req, res) => imageController.getImageById(req, res));
router.get('/:id/file', (req, res) => imageController.getImageFile(req, res));
router.delete('/', (req, res) => imageController.deleteAllImages(req, res));
router.delete('/:id', (req, res) => imageController.deleteImage(req, res));

module.exports = router;
