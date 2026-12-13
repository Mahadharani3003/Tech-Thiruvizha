import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({ isOpen, onClose, title, subtitle, maxWidth = 'max-w-3xl', children }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-aubergine-900/60 backdrop-blur-sm">
      <div className={`bg-white rounded-2xl shadow-elevated border border-ice-silver-200 w-full ${maxWidth} max-h-[92vh] flex flex-col overflow-hidden`}>
        <div className="flex items-start justify-between gap-4 px-6 py-4 bg-aubergine-800 text-white">
          <div>
            <h3 className="text-lg font-bold tracking-tight">{title}</h3>
            {subtitle && <p className="text-xs text-aubergine-200 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-aubergine-200 hover:text-white hover:bg-aubergine-700 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}
