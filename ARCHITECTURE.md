# System Architecture - Image Validation & Cloud Storage System

## Overview
The **Image Validation & Cloud Storage System** is a full-stack, asynchronous image processing application. It accepts user image uploads, validates them against multi-stage quality, security, and AI criteria, converts HEIC images to JPEG, stores metadata in **Supabase PostgreSQL**, stores files in **Supabase Storage** (with local disk cache fallback), and streams live processing events to the client via Server-Sent Events (SSE).

---

## Technical Stack

| Layer | Technologies Used |
| :--- | :--- |
| **Frontend** | React 18, Vite, TypeScript, Lucide Icons, Modular Component Architecture, Vanilla CSS Design System, `heic2any` |
| **Backend API** | Node.js, Express 5, Multer (Memory Storage) |
| **ORM / Database** | Knex.js ORM with **Supabase PostgreSQL** (local SQLite fallback) |
| **Storage Engine** | **Supabase Storage** (S3-compatible API via `@aws-sdk/client-s3`) + Local Disk Cache (`storage/uploads/`) & Base64 Data URL Fallback |
| **Image Processing** | `sharp` (High-performance C++ libvips), `heic-convert` (WASM HEIC decoder) |
| **Blur & Hash Algorithms** | Laplacian Variance (Grayscale 3x3 Convolution), 64-bit dHash (Difference Hashing) |
| **AI Content Validation** | `@tensorflow/tfjs`, `@tensorflow-models/blazeface` (TensorFlow.js face detection) |
| **Real-time Event Stream** | HTTP Server-Sent Events (SSE) |

---

## Validation Engine Pipeline

When an image buffer is submitted, it flows sequentially through a 6-tier validation pipeline:

```mermaid
flowchart TD
    A[Upload Buffer Received] --> B{1. HEIC Check & Conversion}
    B -->|HEIC/HEIF| C[Convert HEIC -> JPEG via Sharp/heic-convert]
    B -->|JPG/PNG| D{Format Check}
    C --> D
    D -->|Invalid Format| R1[REJECT: Unsupported File Format]
    D -->|Valid JPG/PNG| E{2. Size & Resolution}
    E -->|< 300x300 or < 5KB| R2[REJECT: Too Small]
    E -->|Valid Size| F{3. Blur Detection}
    F -->|Laplacian Var < 100| R3[REJECT: Image Blurry]
    F -->|Sharp Image| G{4. Perceptual Similarity}
    G -->|dHash Hamming Dist <= 8| R4[REJECT: Duplicate Image]
    G -->|Unique Image| H{5 & 6. BlazeFace AI Detection}
    H -->|> 1 Face Found| R5[REJECT: Multiple Faces]
    H -->|1 Face & Area < 4%| R6[REJECT: Face Too Small]
    H -->|Valid Face / No Face Violations| ACCEPT[ACCEPT: Store in Storage & Database]
```

### Validation Tier Details
1. **Format Validation**: Checks extension and magic bytes. Allows `.jpg`, `.jpeg`, `.png`, `.heic`.
2. **Resolution & Size Validation**: Enforces minimum `300x300px` resolution and `5 KB` file size.
3. **Blur Detection**: Calculates the variance of the 3x3 Laplacian operator over grayscale pixels. Blurry images exhibit low variance (< 100.0).
4. **Duplicate Similarity**: Computes 64-bit Difference Hash (dHash) and measures Hamming distance against all existing accepted images. Hamming distance <= 8 bits flags near-duplicate images.
5. **Face Count Validation**: Evaluates image tensor using BlazeFace AI model. Rejects images containing >= 2 faces.
6. **Face Size Validation**: Measures bounding box area relative to image area. Rejects images where face area ratio < 4% or height ratio < 12%.

---

## Database Schema (Knex ORM → Supabase PostgreSQL)

```sql
CREATE TABLE images (
  id VARCHAR(36) PRIMARY KEY,
  original_name VARCHAR(255) NOT NULL,
  stored_filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size BIGINT NOT NULL,
  width INT DEFAULT 0,
  height INT DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'PROCESSING',
  rejection_reason TEXT NULL,
  s3_key TEXT NULL,
  s3_url TEXT NULL,
  thumbnail_data TEXT NULL,
  perceptual_hash VARCHAR(64) NULL,
  blur_score FLOAT DEFAULT 0,
  face_count INT DEFAULT 0,
  face_area_ratio FLOAT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

## REST API Specification

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `POST /api/images/upload` | `POST` | Upload single or multiple images (`multipart/form-data`) |
| `GET /api/images` | `GET` | List images with query params (`status`, `search`, `limit`, `offset`) |
| `GET /api/images/:id/file` | `GET` | Stream image binary bytes / thumbnail file directly |
| `GET /api/images/stats` | `GET` | Get total, accepted, rejected counts and acceptance rate percentage |
| `GET /api/images/:id` | `GET` | Fetch metadata details for a specific image |
| `DELETE /api/images/:id` | `DELETE` | Delete image record from database and storage |
| `DELETE /api/images` | `DELETE` | Delete ALL image records from database and storage in one click |
| `GET /api/images/events` | `GET` | Server-Sent Events (SSE) stream for live status notifications |
