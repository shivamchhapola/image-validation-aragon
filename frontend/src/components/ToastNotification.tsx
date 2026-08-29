import React from 'react';
import { CheckCircle2, X } from 'lucide-react';

interface ToastNotificationProps {
  show: boolean;
  message: string;
  onClose: () => void;
}

export const ToastNotification: React.FC<ToastNotificationProps> = ({ show, message, onClose }) => {
  if (!show) return null;

  return (
    <div className="toast-banner">
      <CheckCircle2 size={18} className="text-emerald-500" />
      <span>{message}</span>
      <button
        style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}
        onClick={onClose}
      >
        <X size={16} />
      </button>
    </div>
  );
};
