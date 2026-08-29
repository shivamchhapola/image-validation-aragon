const EventEmitter = require('events');
const { getDbInstance } = require('../db/connection');
const validationService = require('./validationService');
const storageService = require('./s3Service');
const path = require('path');

class QueueService extends EventEmitter {
  constructor() {
    super();
    this.queue = [];
    this.isProcessing = false;
    this.sseClients = new Set();
  }

  /**
   * Add a client response stream to SSE subscribers
   */
  addSseClient(res) {
    this.sseClients.add(res);
    res.on('close', () => {
      this.sseClients.delete(res);
    });
  }

  /**
   * Broadcast real-time SSE event to all connected UI clients
   */
  broadcast(event, data) {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const client of this.sseClients) {
      try {
        client.write(payload);
      } catch (err) {
        this.sseClients.delete(client);
      }
    }
  }

  /**
   * Enqueue job for background image processing
   */
  enqueueJob(job) {
    this.queue.push(job);
    this.broadcast('job:queued', { imageId: job.imageId, originalName: job.originalName });
    this.processNext();
  }

  /**
   * Worker queue loop
   */
  async processNext() {
    if (this.isProcessing || this.queue.length === 0) return;

    this.isProcessing = true;
    const job = this.queue.shift();

    try {
      await this.processJob(job);
    } catch (err) {
      console.error(`[QueueService] Error processing job ${job.imageId}:`, err.message);
    } finally {
      this.isProcessing = false;
      // Continue processing next queued item
      setImmediate(() => this.processNext());
    }
  }

  /**
   * Process single image validation job
   */
  async processJob({ imageId, buffer, originalName, mimeType }) {
    console.log(`[QueueService] Processing image ID ${imageId} (${originalName})...`);
    this.broadcast('job:started', { imageId, originalName });

    const db = getDbInstance();

    // Retrieve existing ACCEPTED image hashes for perceptual duplicate similarity check
    let existingHashes = [];
    try {
      const rows = await db('images')
        .where('status', 'ACCEPTED')
        .whereNotNull('perceptual_hash')
        .select('id', 'perceptual_hash');
      existingHashes = rows.map(r => ({ id: r.id, hash: r.perceptual_hash }));
    } catch (err) {
      console.error('[QueueService] Error fetching existing hashes:', err.message);
    }

    // Run validation pipeline
    const result = await validationService.validateImage({
      buffer,
      originalName,
      mimeType,
      existingHashes
    });

    const now = new Date();

    if (!result.isValid) {
      console.log(`[QueueService] Image ${imageId} REJECTED: ${result.rejectionReason}`);
      
      await db('images')
        .where({ id: imageId })
        .update({
          status: 'REJECTED',
          rejection_reason: result.rejectionReason,
          width: result.width || 0,
          height: result.height || 0,
          file_size: result.fileSizeBytes || buffer.length,
          blur_score: result.blurScore || 0,
          face_count: result.faceCount || 0,
          face_area_ratio: result.faceAreaRatio || 0,
          perceptual_hash: result.perceptualHash || null,
          updated_at: now
        });

      const updatedRecord = await db('images').where({ id: imageId }).first();

      const recordWithFileUrl = {
        ...updatedRecord,
        s3_url: `/api/images/${imageId}/file`
      };

      this.broadcast('job:rejected', {
        imageId,
        record: recordWithFileUrl
      });

      return recordWithFileUrl;
    }

    // Image ACCEPTED: Upload to Supabase Storage or local disk
    const fileExt = result.format === 'jpeg' || result.format === 'jpg' ? '.jpg' : '.png';
    const storageKey = `images/${now.getFullYear()}/${imageId}${fileExt}`;
    const uploadBuffer = result.processedBuffer || buffer;
    const uploadMimeType = result.format === 'jpeg' || result.format === 'jpg' ? 'image/jpeg' : 'image/png';

    console.log(`[QueueService] Uploading image ${imageId} to Supabase Storage...`);
    const { key, url } = await storageService.uploadFile({
      key: storageKey,
      buffer: uploadBuffer,
      mimeType: uploadMimeType
    });

    await db('images')
      .where({ id: imageId })
      .update({
        status: 'ACCEPTED',
        rejection_reason: null,
        s3_key: key,
        s3_url: url,
        width: result.width,
        height: result.height,
        file_size: result.fileSizeBytes,
        blur_score: result.blurScore,
        perceptual_hash: result.perceptualHash,
        face_count: result.faceCount,
        face_area_ratio: result.faceAreaRatio,
        updated_at: now
      });

    const updatedRecord = await db('images').where({ id: imageId }).first();
    console.log(`[QueueService] Image ${imageId} ACCEPTED and stored successfully.`);

    const recordWithFileUrl = {
      ...updatedRecord,
      s3_url: `/api/images/${imageId}/file`
    };

    this.broadcast('job:accepted', {
      imageId,
      record: recordWithFileUrl
    });

    return recordWithFileUrl;
  }
}

module.exports = new QueueService();
