# Smart Image Validation & Storage System

A full-stack, asynchronous image processing application built with **Node.js, Express, React, TypeScript, Supabase PostgreSQL, Supabase Storage, and TensorFlow.js**. 

The system accepts user image uploads, converts iOS HEIC images to JPEG, evaluates images through a 6-tier automated quality/AI validation engine, stores metadata in PostgreSQL, stores files in Supabase Storage (with local disk cache fallback), and streams live validation status to the client via Server-Sent Events (SSE).

---

## 🌟 Key Features

- 📸 **Multi-Format Uploads**: Full support for `.jpg`, `.jpeg`, `.png`, `.heic`, and `.heif` files.
- ⚡ **Asynchronous Worker Queue**: Non-blocking image ingestion returning `202 Accepted` immediately while background workers process validation.
- 📡 **Real-Time Event Streaming**: Live push updates delivered to the browser using HTTP Server-Sent Events (SSE).
- 🛡️ **6-Tier Automated Validation Engine**:
  1. **Format Validation**: Strict MIME type & magic byte checks.
  2. **Resolution & File Size**: Enforces &ge; `300x300px` resolution and &ge; `5 KB` file size.
  3. **Blur Detection**: Calculates Laplacian variance over grayscale pixel matrices (&lt; 100.0 threshold flags blurry photos).
  4. **Perceptual Duplicate Detection**: Computes a 64-bit Difference Hash (dHash) and measures Hamming distance (&le; 8 bits flags duplicates).
  5. **AI Face Count Validation**: Evaluates tensors using BlazeFace neural network to reject multi-person group photos (&gt; 1 face).
  6. **AI Face Area Ratio Validation**: Rejects photos where detected face area ratio is &lt; 4% of total canvas area.
- 💾 **Supabase PostgreSQL & Storage**: Metadata persisted in PostgreSQL via Knex ORM. Hybrid fallback system ensures 100% reliable image previews via `GET /api/images/:id/file`.
- 🎨 **Modern Design**: Clean light UI with portrait photo grid cards, hover rejection tooltips, progress bar indicator, and a one-click **Delete All** reset action.

---

## 🛠️ Technology Stack

| Layer | Technologies Used |
| :--- | :--- |
| **Frontend** | React 18, Vite, TypeScript, Lucide Icons, Modular Component System, `heic2any` |
| **Backend API** | Node.js, Express 5, Multer (Memory Storage) |
| **ORM / Database** | Knex.js ORM with **Supabase PostgreSQL** (local SQLite fallback) |
| **Storage Engine** | **Supabase Storage** (S3-compatible API via `@aws-sdk/client-s3`) + Local Disk Cache & Base64 Fallback |
| **Image Processing** | `sharp` (High-performance C++ libvips), `heic-convert` (WASM HEIC decoder) |
| **AI Validation** | `@tensorflow/tfjs`, `@tensorflow-models/blazeface` (TensorFlow.js BlazeFace) |
| **Real-time Engine** | HTTP Server-Sent Events (SSE) |

---

## 🚀 Quick Start Guide

### Prerequisites
- **Node.js**: v18.x or later
- **npm**: v9.x or later

### 1. Environment Configuration

Create a `.env` file in the `backend/` directory based on the template below:

#### `backend/.env`
```env
PORT=5000
NODE_ENV=development

# Supabase PostgreSQL Connection
DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres

# Supabase Storage Configuration
SUPABASE_STORAGE_BUCKET=image-uploads
SUPABASE_STORAGE_ACCESS_KEY=[ACCESS-KEY-ID]
SUPABASE_STORAGE_SECRET_KEY=[SECRET-ACCESS-KEY]
SUPABASE_STORAGE_ENDPOINT=https://[PROJECT-REF].storage.supabase.co/storage/v1/s3
SUPABASE_STORAGE_REGION=ap-southeast-1
```

---

### 2. Running the Application

#### Start Backend REST API
In a terminal window:
```bash
node backend/src/server.js
```
*The backend API will start on **http://localhost:5000** and auto-migrate the database schema.*

#### Start Frontend UI
In a second terminal window:
```bash
npm --prefix frontend run dev
```
*Open **http://localhost:3000** in your browser.*

---

## 🧪 Automated Testing

### Run Validation System Test Suite
To run the automated 5-test suite covering all validation rules (Blur, Size, Format, Duplicate, Face Detection):
```bash
node backend/tests/run_tests.js
```

### Pre-Generated Test Images
The repository includes pre-generated test image variants in `test_images/generated/`:
- `GOOD_clear_portrait_1.jpg` *(Valid - ACCEPT)*
- `GOOD_clear_portrait_2.jpg` *(Valid - ACCEPT)*
- `GOOD_clear_portrait_3.jpg` *(Valid - ACCEPT)*
- `BAD_too_small_resolution.jpg` *(Rule 1: 100x100px - REJECT)*
- `BAD_too_small_filesize.jpg` *(Rule 1: < 5 KB - REJECT)*
- `BAD_invalid_format.txt` *(Rule 2: Format - REJECT)*
- `BAD_duplicate_of_portrait_1.jpg` *(Rule 3: Duplicate dHash - REJECT)*
- `BAD_blurry_image.jpg` *(Rule 4: Laplacian Blur - REJECT)*
- `BAD_face_too_small.jpg` *(Rule 5: Face area < 4% - REJECT)*
- `BAD_multiple_faces.jpg` *(Rule 6: Multiple faces - REJECT)*

---

## 📑 REST API Endpoints

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `POST /api/images/upload` | `POST` | Upload single/multiple image files (`multipart/form-data`) |
| `GET /api/images` | `GET` | List image records with query filters (`status`, `search`, `limit`, `offset`) |
| `GET /api/images/:id/file` | `GET` | Stream image binary bytes / thumbnail preview directly |
| `GET /api/images/stats` | `GET` | Get total, accepted, rejected counts and acceptance rate percentage |
| `GET /api/images/:id` | `GET` | Fetch metadata details for a specific image |
| `DELETE /api/images/:id` | `DELETE` | Delete single image record from database and storage |
| `DELETE /api/images` | `DELETE` | Delete ALL image records from database and storage in one click |
| `GET /api/images/events` | `GET` | Server-Sent Events (SSE) stream for live real-time status updates |

---

## 📄 Documentation Links
- [System Architecture](ARCHITECTURE.md)
- [Interview & Design Highlights](INTERVIEW_NOTES.md)
- [Developer Setup Guide](SETUP_GUIDE.md)
