import React, { useState, useEffect } from 'react';
import heic2any from 'heic2any';
import { Navbar } from './components/Navbar';
import { UploadSidebar } from './components/UploadSidebar';
import { AcceptedSection, ImageRecord } from './components/AcceptedSection';
import { RejectedSection } from './components/RejectedSection';
import { GuidelinesAccordions } from './components/GuidelinesAccordions';
import { ToastNotification } from './components/ToastNotification';

const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.heic', '.heif'];
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/heic', 'image/heif'];

interface StagedFile {
  id: string;
  file: File;
  previewUrl: string;
  isValid: boolean;
  validationError?: string;
}

export default function App() {
  const [images, setImages] = useState<ImageRecord[]>([]);
  const [stagedFiles, setStagedFiles] = useState<StagedFile[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('Your photos have been successfully uploaded!');

  const fetchImages = async () => {
    try {
      const res = await fetch('/api/images');
      if (res.ok) {
        const json = await res.json();
        setImages(json.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch images:', err);
    }
  };

  useEffect(() => {
    fetchImages();

    // SSE Event Stream Connection
    const eventSource = new EventSource('/api/images/events');

    eventSource.addEventListener('job:accepted', (e: MessageEvent) => {
      const payload = JSON.parse(e.data);
      if (payload.record) {
        setImages(prev => [payload.record, ...prev.filter(i => i.id !== payload.imageId)]);
        setToastMessage('Photo passed all validation checks!');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 4000);
      }
    });

    eventSource.addEventListener('job:rejected', (e: MessageEvent) => {
      const payload = JSON.parse(e.data);
      if (payload.record) {
        setImages(prev => [payload.record, ...prev.filter(i => i.id !== payload.imageId)]);
      }
    });

    eventSource.addEventListener('job:queued', () => {
      fetchImages();
    });

    eventSource.addEventListener('job:deleted', (e: MessageEvent) => {
      const payload = JSON.parse(e.data);
      if (payload.imageId) {
        setImages(prev => prev.filter(i => i.id !== payload.imageId));
      }
    });

    eventSource.addEventListener('job:deleted-all', () => {
      setImages([]);
      setToastMessage('All images deleted.');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    });

    return () => {
      eventSource.close();
    };
  }, []);

  const validateFileLocally = (file: File): { isValid: boolean; error?: string } => {
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    const mime = file.type.toLowerCase();

    if (!ALLOWED_EXTENSIONS.includes(ext) && !ALLOWED_MIME_TYPES.includes(mime)) {
      return {
        isValid: false,
        error: `Format '${ext}' not allowed. Only JPG, PNG, and HEIC are permitted.`
      };
    }

    if (file.size < 5120) {
      return {
        isValid: false,
        error: `File size too small (${(file.size / 1024).toFixed(1)} KB < 5 KB minimum)`
      };
    }

    return { isValid: true };
  };

  const stageFiles = async (files: FileList | File[]) => {
    const newStaged: StagedFile[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const validation = validateFileLocally(file);
      let previewUrl = '';

      const isHeic = file.name.toLowerCase().endsWith('.heic') || file.type.includes('heic');

      if (validation.isValid) {
        if (isHeic) {
          try {
            const blob = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.7 });
            const resultBlob = Array.isArray(blob) ? blob[0] : blob;
            previewUrl = URL.createObjectURL(resultBlob);
          } catch {
            previewUrl = '';
          }
        } else {
          previewUrl = URL.createObjectURL(file);
        }
      }

      newStaged.push({
        id: Math.random().toString(36).substring(2, 9),
        file,
        previewUrl,
        isValid: validation.isValid,
        validationError: validation.error
      });
    }

    setStagedFiles(prev => [...prev, ...newStaged]);
    uploadStagedBatch([...stagedFiles, ...newStaged]);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      stageFiles(e.dataTransfer.files);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      stageFiles(e.target.files);
    }
  };

  const uploadStagedBatch = async (filesToUpload: StagedFile[]) => {
    const validStaged = filesToUpload.filter(f => f.isValid);
    if (validStaged.length === 0) return;

    setIsUploading(true);
    const formData = new FormData();
    validStaged.forEach(f => formData.append('images', f.file));

    try {
      const res = await fetch('/api/images/upload', {
        method: 'POST',
        body: formData
      });

      if (res.ok) {
        setStagedFiles([]);
        fetchImages();
      } else {
        let errorMessage = `HTTP ${res.status} ${res.statusText}`;
        try {
          const rawText = await res.text();
          if (rawText) {
            try {
              const errorJson = JSON.parse(rawText);
              errorMessage = errorJson.error || rawText;
            } catch {
              errorMessage = rawText;
            }
          }
        } catch {
          // ignore
        }
        alert(`Upload error: ${errorMessage}`);
      }
    } catch (err: any) {
      alert(`Network error uploading files: ${err.message}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteSingle = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/images/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setImages(prev => prev.filter(i => i.id !== id));
      }
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  const handleDeleteAll = async () => {
    setIsDeleting(true);
    // Instant visual removal from UI
    setImages([]);

    try {
      const res = await fetch('/api/images', { method: 'DELETE' });
      if (res.ok) {
        setToastMessage('All images deleted successfully!');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
      }
    } catch (err) {
      console.error('Delete all error:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  const acceptedImages = images.filter(img => img.status === 'ACCEPTED');
  const rejectedImages = images.filter(img => img.status === 'REJECTED');
  const processingImages = images.filter(img => img.status === 'PROCESSING');

  const acceptedCount = acceptedImages.length;
  const targetCount = 10;

  return (
    <div>
      {/* Generic Navbar */}
      <Navbar
        acceptedCount={acceptedCount}
        targetCount={targetCount}
        isDeleting={isDeleting}
        onDeleteAll={handleDeleteAll}
      />

      {/* Main Split Layout */}
      <div className="page-container">
        {/* Left Column: Upload Sidebar */}
        <UploadSidebar
          isUploading={isUploading}
          dragActive={dragActive}
          processingImages={processingImages}
          onDrag={handleDrag}
          onDrop={handleDrop}
          onFileSelect={handleFileChange}
        />

        {/* Right Column: Main Content Area */}
        <main className="main-content">
          <div className="content-header">
            <span className="content-header-title">Uploaded Images</span>
            <span className="content-header-count">{acceptedCount} of {targetCount}</span>
          </div>

          {/* Accepted Photos Section */}
          <AcceptedSection images={acceptedImages} onDelete={handleDeleteSingle} />

          {/* Rejected Photos Section */}
          <RejectedSection
            images={rejectedImages}
            acceptedCount={acceptedCount}
            onDelete={handleDeleteSingle}
          />

          {/* Guidelines Accordions */}
          <GuidelinesAccordions />
        </main>
      </div>

      {/* Toast Notification Banner */}
      <ToastNotification
        show={showToast}
        message={toastMessage}
        onClose={() => setShowToast(false)}
      />
    </div>
  );
}
