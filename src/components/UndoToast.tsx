import React from 'react';
import { RotateCcw, X } from 'lucide-react';

interface UndoToastProps {
  message: string;
  onUndo: () => void;
  onDismiss: () => void;
}

export const UndoToast: React.FC<UndoToastProps> = ({ message, onUndo, onDismiss }) => {
  return (
    <div role="status" aria-live="polite" className="undo-toast">
      <span style={{ fontSize: '13px', fontWeight: 500 }}>{message}</span>
      <button className="btn btn-primary btn-sm" onClick={onUndo}>
        <RotateCcw size={13} /> Desfazer
      </button>
      <button
        className="btn btn-sm"
        style={{ padding: '4px 6px' }}
        onClick={onDismiss}
        aria-label="Fechar aviso"
      >
        <X size={13} />
      </button>
    </div>
  );
};
