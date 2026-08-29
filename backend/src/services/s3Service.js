const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const fs = require('fs');
const path = require('path');
const config = require('../config');

/**
 * Storage service that connects to Supabase Storage (S3-compatible API)
 * with a local disk fallback when credentials are not configured.
 */
class StorageService {
  constructor() {
    this.isSupabaseConfigured = Boolean(
      config.storage.accessKeyId && config.storage.secretAccessKey && config.storage.bucket
    );

    if (this.isSupabaseConfigured) {
      console.log(`[Storage] Configured with Supabase Storage (Bucket: ${config.storage.bucket})`);
      const clientConfig = {
        region: config.storage.region,
        credentials: {
          accessKeyId: config.storage.accessKeyId,
          secretAccessKey: config.storage.secretAccessKey,
        }
      };

      if (config.storage.endpoint) {
        clientConfig.endpoint = config.storage.endpoint;
        clientConfig.forcePathStyle = true;
      }

      this.client = new S3Client(clientConfig);
    } else {
      console.log('[Storage] Supabase Storage credentials not set. Using local disk storage fallback...');
      if (!fs.existsSync(config.storage.localStorageDir)) {
        fs.mkdirSync(config.storage.localStorageDir, { recursive: true });
      }
    }
  }

  /**
   * Upload file buffer to Supabase Storage or local disk
   */
  async uploadFile({ key, buffer, mimeType }) {
    if (this.isSupabaseConfigured) {
      const command = new PutObjectCommand({
        Bucket: config.storage.bucket,
        Key: key,
        Body: buffer,
        ContentType: mimeType
      });

      await this.client.send(command);

      // Build public URL for Supabase Storage
      let url;
      if (config.storage.endpoint && config.storage.endpoint.includes('supabase.co')) {
        const cleanEndpoint = config.storage.endpoint.replace('.storage.supabase.co', '.supabase.co');
        const baseUrl = cleanEndpoint.replace(/\/storage\/v1\/s3\/?$/, '');
        url = `${baseUrl}/storage/v1/object/public/${config.storage.bucket}/${key}`;
      } else {
        url = `${config.storage.endpoint}/${config.storage.bucket}/${key}`;
      }

      return { key, url };
    } else {
      // Local disk fallback
      const filePath = path.join(config.storage.localStorageDir, key);
      const fileDir = path.dirname(filePath);
      if (!fs.existsSync(fileDir)) {
        fs.mkdirSync(fileDir, { recursive: true });
      }

      await fs.promises.writeFile(filePath, buffer);
      const url = `/storage/uploads/${key}`;

      return { key, url };
    }
  }

  /**
   * Read file buffer from Supabase Storage or local disk
   */
  async getFileBuffer(key) {
    if (this.isSupabaseConfigured) {
      const command = new GetObjectCommand({
        Bucket: config.storage.bucket,
        Key: key
      });
      const response = await this.client.send(command);
      const chunks = [];
      for await (const chunk of response.Body) {
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    } else {
      const filePath = path.join(config.storage.localStorageDir, key);
      return await fs.promises.readFile(filePath);
    }
  }

  /**
   * Delete file from Supabase Storage or local disk
   */
  async deleteFile(key) {
    if (!key) return;

    if (this.isSupabaseConfigured) {
      try {
        const command = new DeleteObjectCommand({
          Bucket: config.storage.bucket,
          Key: key
        });
        await this.client.send(command);
      } catch (err) {
        console.error(`[Storage] Failed to delete key ${key} from Supabase:`, err.message);
      }
    } else {
      try {
        const filePath = path.join(config.storage.localStorageDir, key);
        if (fs.existsSync(filePath)) {
          await fs.promises.unlink(filePath);
        }
      } catch (err) {
        console.error(`[Storage] Failed to delete local file ${key}:`, err.message);
      }
    }
  }
}

module.exports = new StorageService();
