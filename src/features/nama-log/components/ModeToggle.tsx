import React from 'react';
import type { SubmissionMode } from '@/types';

interface ModeToggleProps {
  mode: SubmissionMode;
  onChange: (mode: SubmissionMode) => void;
}

export const ModeToggle: React.FC<ModeToggleProps> = ({ mode, onChange }) => {
  return (
    <div className="mode-toggle" role="radiogroup" aria-label="Nama log input mode">
      <button
        type="button"
        className={mode === 'audio' ? 'mode-active' : ''}
        onClick={() => onChange('audio')}
        aria-checked={mode === 'audio'}
      >
        Record Audio
      </button>
      <button
        type="button"
        className={mode === 'manual' ? 'mode-active' : ''}
        onClick={() => onChange('manual')}
        aria-checked={mode === 'manual'}
      >
        Enter Manually
      </button>
    </div>
  );
};
