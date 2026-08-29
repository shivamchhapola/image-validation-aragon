const express = require('express');
const cors = require('cors');
const path = require('path');
const config = require('./config');
const { initDbSchema } = require('./db/connection');
const imageRoutes = require('./routes/imageRoutes');

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve local storage files (fallback when Supabase Storage is not configured)
app.use('/storage/uploads', express.static(config.storage.localStorageDir));

// API Routes
app.use('/api/images', imageRoutes);

// Healthcheck
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date(),
    service: 'Aragon Image Validator API'
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('[Server] Internal Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error'
  });
});

// Start Server & Initialize Database
async function startServer() {
  try {
    console.log('[Server] Initializing Database Schema...');
    await initDbSchema();

    app.listen(config.port, () => {
      console.log(`=======================================================`);
      console.log(`  🚀 Aragon Image Validator REST API running on port ${config.port}`);
      console.log(`  🌐 Health check: http://localhost:${config.port}/api/health`);
      console.log(`  📁 Local storage: http://localhost:${config.port}/storage/uploads`);
      console.log(`=======================================================`);
    });
  } catch (err) {
    console.error('[Server] Startup failed:', err);
    process.exit(1);
  }
}

startServer();
