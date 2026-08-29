# Project Requirements & Validation Specification

## Core Requirements

Your users should be able to:

### **Frontend**
- Users should be able to **upload images**, which will be categorized into **Accepted** and **Rejected** sections based on validations.
- Implement **frontend validations** to allow only **HEIC, PNG, and JPEG** formats before uploading.
- Provide **real-time feedback** to users about the status of their uploads (e.g., success, failure, reasons for rejection).
- Use **state management** (e.g., React hooks) for handling the image upload process.
- Display **image previews** for uploaded files.

### **Backend**
- Develop a **REST API** using **Node.js** with **Express** or **GraphQL**.
- Store image metadata and statuses in a **PostgreSQL** database with a well-structured schema (uses Knex.js ORM with PostgreSQL or embedded local SQLite fallback).
- Store image files in **Amazon S3** or an equivalent cloud storage service (includes S3 client support + local cloud-emulated storage adapter).
- Ensure API endpoints follow proper **RESTful or GraphQL conventions** (e.g., CRUD operations).
- Design an efficient system for **storing, retrieving, and processing images** asynchronously.
- Implement **secure file handling** to prevent vulnerabilities.
- Use an **ORM** (Knex.js, Prisma, Objection.js, or Sequelize) for database interactions.
- Optimize database queries for **performance and scalability** to handle **large-scale uploads**.
- Implement a system for **converting HEIC images** to PNG or JPEG format using an image processing library (`sharp` / `heic-convert`).

### **Validation Requirements**
The image validation rules to implement:
1. **Reject images** that are **too small** in size (< 5 KB) or resolution (< 300x300px).
2. **Reject images** that are not in **JPG, PNG, or HEIC** format.
3. **Reject images** that are **too similar** to an existing one (64-bit dHash Hamming distance <= 8).
4. **Reject blurry images** (Laplacian variance < 100.0).
5. **Reject images** if the **detected face is too small** (Face area < 4% of total image or height < 12%).
6. **Reject images** containing **multiple faces** (> 1 face).
