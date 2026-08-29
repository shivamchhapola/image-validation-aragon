import React, { useState } from 'react';
import { CheckCircle2, XCircle, ChevronDown, ChevronUp } from 'lucide-react';

export const GuidelinesAccordions: React.FC = () => {
  const [reqOpen, setReqOpen] = useState(false);
  const [restOpen, setRestOpen] = useState(false);

  return (
    <>
      <div className="accordion-box">
        <div className="accordion-header green" onClick={() => setReqOpen(!reqOpen)}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <CheckCircle2 size={20} /> Photo Requirements
          </div>
          {reqOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
        </div>
        {reqOpen && (
          <div className="accordion-body">
            <ul style={{ paddingLeft: '1.25rem' }}>
              <li>Clear, high-resolution portrait or selfie images (&ge; 300x300px)</li>
              <li>Good lighting with visible single face features</li>
              <li>Supported formats: JPG, PNG, HEIC</li>
            </ul>
          </div>
        )}
      </div>

      <div className="accordion-box">
        <div className="accordion-header red" onClick={() => setRestOpen(!restOpen)}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <XCircle size={20} /> Photo Restrictions
          </div>
          {restOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
        </div>
        {restOpen && (
          <div className="accordion-body">
            <ul style={{ paddingLeft: '1.25rem' }}>
              <li>No blurry or pixelated images (Laplacian variance &lt; 100.0)</li>
              <li>No group photos with multiple human faces (&gt; 1 face)</li>
              <li>No duplicate or near-identical uploads (dHash similarity &le; 8 bits)</li>
              <li>No images where detected face is too small or far away</li>
            </ul>
          </div>
        )}
      </div>
    </>
  );
};
