import React from 'react';
import { ShieldCheck, Trash2, RefreshCw } from 'lucide-react';

interface NavbarProps {
  acceptedCount: number;
  targetCount: number;
  isDeleting: boolean;
  onDeleteAll: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  acceptedCount,
  targetCount,
  isDeleting,
  onDeleteAll,
}) => {
  const progressPercent = Math.min(100, (acceptedCount / targetCount) * 100);

  return (
    <header className="aragon-navbar">
      <div className="aragon-brand">
        <div className="brand-flame">
          <ShieldCheck size={20} />
        </div>
        <span>Image Validator</span>
      </div>

      <div className="nav-progress-bar">
        <div className="nav-progress-fill" style={{ width: `${progressPercent}%` }}></div>
      </div>

      <button
        className="btn-delete-all"
        disabled={isDeleting}
        title="Delete All Images"
        onClick={onDeleteAll}
      >
        {isDeleting ? (
          <>
            <RefreshCw size={14} className="animate-spin" /> Deleting...
          </>
        ) : (
          <>
            <Trash2 size={14} /> Delete All
          </>
        )}
      </button>
    </header>
  );
};
