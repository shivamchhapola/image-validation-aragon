import React from 'react';
import { Trash2 } from 'lucide-react';

export interface ImageRecord {
  id: string;
  original_name: string;
  stored_filename: string;
  mime_type: string;
  file_size: number;
  width: number;
  height: number;
  status: 'ACCEPTED' | 'REJECTED' | 'PROCESSING';
  rejection_reason?: string;
  s3_key?: string;
  s3_url?: string;
  thumbnail_data?: string;
  perceptual_hash?: string;
  blur_score?: number;
  face_count?: number;
  face_area_ratio?: number;
  created_at: string;
}

interface AcceptedSectionProps {
  images: ImageRecord[];
  onDelete: (id: string, e: React.MouseEvent) => void;
}

export const AcceptedSection: React.FC<AcceptedSectionProps> = ({ images, onDelete }) => {
  if (images.length === 0) return null;

  return (
    <section className="section-box">
      <h3 className="section-title">Accepted Photos</h3>
      <p className="section-subtitle">
        These images passed all quality & content scoring rules.
      </p>

      <div className="photo-grid">
        {images.map(img => {
          const imgSrc = img.thumbnail_data || img.s3_url;
          return (
            <div key={img.id} className="photo-card-wrapper">
              <div className="photo-card">
                {imgSrc ? (
                  <img
                    src={imgSrc}
                    alt={img.original_name}
                    className="photo-card-img"
                    onError={(e) => {
                      if (img.thumbnail_data && e.currentTarget.src !== img.thumbnail_data) {
                        e.currentTarget.src = img.thumbnail_data;
                      } else if (img.s3_url && e.currentTarget.src !== img.s3_url) {
                        e.currentTarget.src = img.s3_url;
                      }
                    }}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center h-full p-2 text-center text-xs text-gray-400">
                    <span>{img.original_name}</span>
                  </div>
                )}
                <button
                  className="photo-card-trash"
                  title="Delete image"
                  onClick={e => onDelete(img.id, e)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
