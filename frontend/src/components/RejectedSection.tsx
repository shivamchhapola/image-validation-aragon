import React, { useState } from 'react';
import { Trash2, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react';
import { ImageRecord } from './AcceptedSection';

interface RejectedSectionProps {
  images: ImageRecord[];
  acceptedCount: number;
  onDelete: (id: string, e: React.MouseEvent) => void;
}

export const RejectedSection: React.FC<RejectedSectionProps> = ({
  images,
  acceptedCount,
  onDelete,
}) => {
  const [isOpen, setIsOpen] = useState(true);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (images.length === 0) return null;

  const getShortRejectionLabel = (reason?: string) => {
    if (!reason) return 'Failed guidelines';
    const r = reason.toLowerCase();
    if (r.includes('blurry')) return 'Blurry face detected';
    if (r.includes('resolution') || r.includes('far')) return 'Face is too far away';
    if (r.includes('similar')) return 'Too similar to another upload';
    if (r.includes('multiple')) return 'Multiple faces detected';
    if (r.includes('small')) return 'Face is too small';
    if (r.includes('format')) return 'Unsupported format';
    return 'Quality test failed';
  };

  return (
    <section className="section-box">
      <div className="section-box-header" onClick={() => setIsOpen(!isOpen)}>
        <h3 className="section-title">Some Photos Didn’t Meet Our Guidelines</h3>
        {isOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
      </div>

      <p className="section-subtitle">
        You've uploaded {acceptedCount} valid photos. Replacing these rejected images is optional.
      </p>

      {isOpen && (
        <div className="photo-grid">
          {images.map(img => {
            const imgSrc = img.thumbnail_data || img.s3_url;
            return (
              <div
                key={img.id}
                className="photo-card-wrapper"
                onMouseEnter={() => setHoveredId(img.id)}
                onMouseLeave={() => setHoveredId(null)}
              >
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

                  {/* Tooltip Popover */}
                  {hoveredId === img.id && (
                    <div className="rejection-tooltip">
                      <div className="tooltip-header">
                        <AlertCircle size={14} /> Try again
                      </div>
                      <div className="tooltip-body">
                        {img.rejection_reason || 'This photo did not pass quality rules.'}
                      </div>
                    </div>
                  )}
                </div>

                <span className="rejection-label">
                  {getShortRejectionLabel(img.rejection_reason)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
