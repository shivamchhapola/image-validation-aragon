# Developer Setup Guide - Image Validation & Storage Application

This guide walks you through setting up and running the **Image Validation System**.

---

## Prerequisites
- **Node.js**: v18.x or later
- **npm**: v9.x or later

---

## 1. Environment Configuration

### Backend `.env` (`backend/.env`)

```env
PORT=5000
NODE_ENV=development

# Supabase PostgreSQL Database Connection
DATABASE_URL=postgresql://postgres:e5gjf3ztpy583OIH@db.gdobdejzewhjrrkcghqd.supabase.co:5432/postgres

# Supabase Storage Configuration
SUPABASE_STORAGE_BUCKET=image-uploads
SUPABASE_STORAGE_ACCESS_KEY=f6087f0e4cccea3fb3cb04dd39de1224
SUPABASE_STORAGE_SECRET_KEY=9c130aaa9d0b7057bf20749f329a20fed0421fef3c47c9e9a3dd81034c6e9979
SUPABASE_STORAGE_ENDPOINT=https://gdobdejzewhjrrkcghqd.storage.supabase.co/storage/v1/s3
SUPABASE_STORAGE_REGION=ap-southeast-1
```

---

## 2. Quick Start (Running Backend & Frontend)

### Start Backend Server
In a terminal window at the project root:
```bash
node backend/src/server.js
```
The REST API will start on **http://localhost:5000**. On first run, it automatically connects to Supabase PostgreSQL and creates the database schema.

### Start Frontend Dev Server
In a second terminal window:
```bash
npm --prefix frontend run dev
```
Open **http://localhost:3000** in your browser.

---

## 3. Running Automated Test Suite
To verify all 6 validation rules (Blur, Resolution, Format, Duplicate, Face Detection):
```bash
node backend/tests/run_tests.js
```

---

## 4. Testing Sample Images
Pre-generated test variants covering all 6 validation rules are located in `test_images/generated/`:
- `GOOD_clear_portrait_1.jpg` (Valid - Accept)
- `GOOD_clear_portrait_2.jpg` (Valid - Accept)
- `GOOD_clear_portrait_3.jpg` (Valid - Accept)
- `BAD_too_small_resolution.jpg` (Rule 1: Resolution < 300x300px)
- `BAD_too_small_filesize.jpg` (Rule 1: Size < 5 KB)
- `BAD_invalid_format.txt` (Rule 2: Format)
- `BAD_duplicate_of_portrait_1.jpg` (Rule 3: Duplicate dHash similarity)
- `BAD_blurry_image.jpg` (Rule 4: Laplacian Blur)
- `BAD_face_too_small.jpg` (Rule 5: Face area < 4%)
- `BAD_multiple_faces.jpg` (Rule 6: Multiple faces)
