const crypto = require('crypto');
const { getDbInstance } = require('../db/connection');
const queueService = require('../services/queueService');
const storageService = require('../services/s3Service');
const path = require('path');

class ImageController {
  /**
   * Upload single or multiple images
   */
  async uploadImages(req, res) {
    try {
      const files = req.files || (req.file ? [req.file] : []);

      if (files.length === 0) {
        return res.status(400).json({ error: 'No image files provided in upload request.' });
      }

      const db = getDbInstance();
      const createdRecords = [];
      const sharp = require('sharp');

      for (const file of files) {
        const imageId = crypto.randomUUID();
        const originalName = file.originalname;
        const mimeType = file.mimetype;
        const fileSizeBytes = file.size;

        const storedFilename = `${imageId}${path.extname(originalName)}`;
        const fs = require('fs');
        const localDir = path.join(__dirname, '../../storage/uploads');
        if (!fs.existsSync(localDir)) {
          fs.mkdirSync(localDir, { recursive: true });
        }
        await fs.promises.writeFile(path.join(localDir, storedFilename), file.buffer);

        let thumbnailData = null;
        try {
          // Generate small fast preview thumbnail base64 data URL
          const thumbBuf = await sharp(file.buffer)
            .resize(300, 350, { fit: 'cover' })
            .jpeg({ quality: 70 })
            .toBuffer();
          thumbnailData = `data:image/jpeg;base64,${thumbBuf.toString('base64')}`;
        } catch {
          // If file is not an image or unparseable, thumbnailData stays null
        }

        const newRecord = {
          id: imageId,
          original_name: originalName,
          stored_filename: storedFilename,
          mime_type: mimeType,
          file_size: fileSizeBytes,
          status: 'PROCESSING',
          thumbnail_data: thumbnailData,
          created_at: new Date(),
          updated_at: new Date()
        };

        await db('images').insert(newRecord);
        createdRecords.push(newRecord);

        // Enqueue background processing job
        queueService.enqueueJob({
          imageId,
          buffer: file.buffer,
          originalName,
          mimeType
        });
      }

      return res.status(202).json({
        message: `${createdRecords.length} image(s) queued for validation and processing.`,
        data: createdRecords
      });
    } catch (err) {
      console.error('[ImageController] Upload error:', err);
      return res.status(500).json({ error: `Upload failed: ${err.message}` });
    }
  }

  /**
   * List images with filtering, search, and pagination
   */
  async getImages(req, res) {
    try {
      const { status, search, limit = 50, offset = 0 } = req.query;
      const db = getDbInstance();

      let query = db('images').select('*').orderBy('created_at', 'desc');

      if (status && ['ACCEPTED', 'REJECTED', 'PROCESSING'].includes(status.toUpperCase())) {
        query = query.where('status', status.toUpperCase());
      }

      if (search) {
        query = query.where(builder => {
          builder.whereILike('original_name', `%${search}%`)
            .orWhereILike('rejection_reason', `%${search}%`);
        });
      }

      query = query.limit(parseInt(limit, 10)).offset(parseInt(offset, 10));

      const records = await query;
      const formattedRecords = records.map(r => ({
        ...r,
        s3_url: `/api/images/${r.id}/file`
      }));

      return res.json({
        data: formattedRecords,
        count: formattedRecords.length
      });
    } catch (err) {
      console.error('[ImageController] Get images error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Get image validation summary metrics
   */
  async getStats(req, res) {
    try {
      const db = getDbInstance();
      const rows = await db('images').select('status');

      const total = rows.length;
      const accepted = rows.filter(r => r.status === 'ACCEPTED').length;
      const rejected = rows.filter(r => r.status === 'REJECTED').length;
      const processing = rows.filter(r => r.status === 'PROCESSING').length;
      const acceptanceRate = total > 0 ? ((accepted / total) * 100).toFixed(1) : '0.0';

      return res.json({
        total,
        accepted,
        rejected,
        processing,
        acceptanceRate: parseFloat(acceptanceRate)
      });
    } catch (err) {
      console.error('[ImageController] Get stats error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Get single image detail
   */
  async getImageById(req, res) {
    try {
      const { id } = req.params;
      const db = getDbInstance();

      const record = await db('images').where({ id }).first();

      if (!record) {
        return res.status(404).json({ error: 'Image record not found.' });
      }

      return res.json({ data: record });
    } catch (err) {
      console.error('[ImageController] Get image by ID error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Serve image binary/thumbnail file directly by ID
   */
  async getImageFile(req, res) {
    try {
      const { id } = req.params;
      const db = getDbInstance();

      const record = await db('images').where({ id }).first();

      if (!record) {
        return res.status(404).send('Image not found');
      }

      // 1. Check local disk cache file
      const fs = require('fs');
      if (record.stored_filename) {
        const localFilePath = path.join(__dirname, '../../storage/uploads', record.stored_filename);
        if (fs.existsSync(localFilePath)) {
          return res.sendFile(localFilePath);
        }
      }

      // 2. If thumbnail_data base64 URL exists, decode and serve
      if (record.thumbnail_data && record.thumbnail_data.startsWith('data:')) {
        const parts = record.thumbnail_data.split(';base64,');
        const mime = parts[0].replace('data:', '');
        const imgBuf = Buffer.from(parts[1], 'base64');
        res.setHeader('Content-Type', mime);
        return res.send(imgBuf);
      }

      // 3. Try fetching from storageService
      if (record.s3_key) {
        try {
          const buf = await storageService.getFileBuffer(record.s3_key);
          res.setHeader('Content-Type', record.mime_type || 'image/jpeg');
          return res.send(buf);
        } catch {
          // fallback
        }
      }

      return res.status(404).send('Image file unavailable');
    } catch (err) {
      console.error('[ImageController] Get image file error:', err);
      return res.status(500).send(err.message);
    }
  }

  /**
   * Delete ALL images from DB and Storage
   */
  async deleteAllImages(req, res) {
    try {
      const db = getDbInstance();
      const records = await db('images').select('s3_key', 'stored_filename');

      const fs = require('fs');
      const localDir = path.join(__dirname, '../../storage/uploads');

      for (const record of records) {
        if (record.s3_key) {
          await storageService.deleteFile(record.s3_key);
        }
        if (record.stored_filename) {
          try {
            const localFilePath = path.join(localDir, record.stored_filename);
            if (fs.existsSync(localFilePath)) {
              fs.unlinkSync(localFilePath);
            }
          } catch {
            // ignore
          }
        }
      }

      await db('images').del();
      queueService.broadcast('job:deleted-all', {});

      return res.json({ message: 'All images deleted successfully.' });
    } catch (err) {
      console.error('[ImageController] Delete all error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Delete image from DB and Supabase Storage
   */
  async deleteImage(req, res) {
    try {
      const { id } = req.params;
      const db = getDbInstance();

      const record = await db('images').where({ id }).first();

      if (!record) {
        return res.status(404).json({ error: 'Image record not found.' });
      }

      if (record.s3_key) {
        await storageService.deleteFile(record.s3_key);
      }

      await db('images').where({ id }).del();

      queueService.broadcast('job:deleted', { imageId: id });

      return res.json({ message: 'Image deleted successfully.', id });
    } catch (err) {
      console.error('[ImageController] Delete image error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Server-Sent Events stream connection
   */
  subscribeEvents(req, res) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(`event: connected\ndata: ${JSON.stringify({ time: new Date() })}\n\n`);

    queueService.addSseClient(res);
  }
}

module.exports = new ImageController();
