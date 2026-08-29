import React, { useRef } from 'react';
import { ArrowLeft, Upload, RefreshCw } from 'lucide-react';

interface UploadSidebarProps {
  isUploading: boolean;
  dragActive: boolean;
  processingImages: Array<{ id: string; original_name: string }>;
  onDrag: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const UploadSidebar: React.FC<UploadSidebarProps> = ({
  isUploading,
  dragActive,
  processingImages,
  onDrag,
  onDrop,
  onFileSelect,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <aside className="upload-sidebar">
      <button className="btn-back">
        <ArrowLeft size={14} /> Back
      </button>

      <h2 className="sidebar-title">Upload photos</h2>
      <p className="sidebar-desc">
        Select your photos for automated quality validation. Uploading a mix of close-ups, selfies, and mid-range shots helps evaluate face size, blur, and duplicate detection.
      </p>

      {/* Upload Box */}
      <div
        className={`dropzone-box ${dragActive ? 'drag-active' : ''}`}
        onDragEnter={onDrag}
        onDragLeave={onDrag}
        onDragOver={onDrag}
        onDrop={onDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.heic,.heif,image/jpeg,image/png,image/heic,image/heif"
          onChange={onFileSelect}
          style={{ display: 'none' }}
        />

        <button
          className="btn-orange-upload"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
        >
          {isUploading ? (
            <>
              <RefreshCw size={16} className="animate-spin" /> Uploading...
            </>
          ) : (
            <>
              <Upload size={16} /> Upload files
            </>
          )}
        </button>

        <p className="dropzone-hint">
          Click to upload or drag and drop<br />
          PNG, JPG, HEIC up to 25MB
        </p>
      </div>

      {/* Uploading File Progress List */}
      {processingImages.length > 0 && (
        <div className="staged-list-sidebar">
          <p style={{ fontSize: '0.75rem', color: '#6b7280', fontWeight: 600 }}>
            Processing uploaded batch ({processingImages.length})...
          </p>
          {processingImages.map(img => (
            <div key={img.id} className="staged-item">
              <span className="staged-item-name">{img.original_name}</span>
              <RefreshCw size={14} className="animate-spin text-amber-500" />
            </div>
          ))}
        </div>
      )}
    </aside>
  );
};
