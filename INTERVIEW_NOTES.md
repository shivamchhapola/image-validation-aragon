# Technical Highlights & Architecture Overview

## Key Design & Implementation Decisions

### 1. Asynchronous Processing Queue & Server-Sent Events (SSE)
- **Challenge**: Image processing (HEIC conversion, Laplacian blur calculations, dHash similarity, BlazeFace AI inference) can take 100ms - 800ms per file. Synchronous HTTP responses during batch uploads lead to timeouts and degraded UX.
- **Solution**: The backend returns HTTP `202 Accepted` immediately upon receiving files and enqueues jobs into an in-memory queue (`QueueService`). The React frontend subscribes to a Server-Sent Events (SSE) endpoint (`/api/images/events`) to receive live push updates (`job:queued`, `job:accepted`, `job:rejected`, `job:deleted`, `job:deleted-all`) directly into React state.

### 2. Supabase Integration with Hybrid Storage Fallback
- **Database**: Supabase managed PostgreSQL connected via Knex.js ORM. The schema is automatically created and migrated on application startup.
- **Storage**: Supabase Storage exposes an S3-compatible API using `@aws-sdk/client-s3`.
- **Hybrid Storage Reliability**: To ensure image previews render 100% reliably regardless of cloud bucket visibility/CORS settings, uploaded image buffers are cached to local disk (`storage/uploads/`) and small base64 preview thumbnails (`thumbnail_data`) are stored directly in PostgreSQL. The backend route `GET /api/images/:id/file` streams image bytes directly to the browser.

### 3. Comprehensive 6-Tier Image Validation Engine
1. **Format Validation**: Restricts uploads strictly to `.jpg`, `.jpeg`, `.png`, `.heic`, and `.heif`.
2. **HEIC Auto-Conversion**: Converts iOS `.heic` photos to standard JPEG before storage and AI evaluation using `sharp` / `heic-convert`.
3. **Resolution & Size Validation**: Enforces minimum `300x300px` resolution and `5 KB` file size.
4. **Blur Detection**: Calculates the variance of a 3x3 discrete Laplacian operator kernel over normalized grayscale pixel arrays (Variance < 100.0 flags blurry uploads).
5. **Perceptual Duplicate Detection**: Computes a 64-bit Difference Hash (dHash) comparing neighboring pixel gradients. Evaluates against existing accepted hashes using bitwise XOR Hamming distance (<= 8 bits flags duplicate uploads).
6. **AI Face Detection**: Leverages TensorFlow.js BlazeFace model to count detected human faces (<= 1) and calculate face bounding-box area ratios (>= 4%).

### 4. Modular Frontend Architecture & Clean Styling
- **Navbar**: Generic brand title ("Image Validator"), progress bar indicator, aligned **Delete All** button with spinner state.
- **Upload Sidebar**: Drag & drop target, file picker button, real-time batch processing indicator.
- **Accepted Photos Section**: Responsive grid of portrait (3:4) photo cards with hover trash buttons.
- **Rejected Photos Section**: Collapsible guidelines accordion, short rejection reason tags ("Blurry face detected", "Face is too far away", "Too similar to another upload", "Multiple faces detected"), and hover tooltip popovers displaying full AI explanations.
- **Photo Requirements & Restrictions**: Expandable guidelines accordions.
