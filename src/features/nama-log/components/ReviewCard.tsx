import React from 'react';
import type { NamaLogFields, SubmissionMode } from '@/types';

interface ReviewCardProps {
  mode: SubmissionMode;
  fields: NamaLogFields;
  transcript: string;
  isSubmitting: boolean;
  submitError: string;
  onBack: () => void;
  onSubmit: () => void;
}

export const ReviewCard: React.FC<ReviewCardProps> = ({
  mode,
  fields,
  transcript,
  isSubmitting,
  submitError,
  onBack,
  onSubmit
}) => {
  return (
    <section className="panel review-panel">
      <header className="panel-header">
        <h3>Review & Confirm</h3>
        <p>Please verify these values before final submission.</p>
      </header>

      <div className="review-grid">
        <div>
          <span>Input Mode</span>
          <strong>{mode === 'audio' ? 'Record Audio' : 'Manual Entry'}</strong>
        </div>
        <div>
          <span>Name</span>
          <strong>{fields.name}</strong>
        </div>
        <div>
          <span>State</span>
          <strong>{fields.state}</strong>
        </div>
        <div>
          <span>Time Chanted</span>
          <strong>{fields.timeChanted}</strong>
        </div>
        <div className="full-width">
          <span>Nama Chanted (Count)</span>
          <strong>{fields.namaChanted}</strong>
        </div>
        {mode === 'audio' && transcript.trim() && (
          <div className="full-width">
            <span>Transcript Snapshot</span>
            <p className="transcript-preview">{transcript.trim()}</p>
          </div>
        )}
      </div>

      {submitError && <div className="error-banner">{submitError}</div>}

      <div className="button-row">
        <button type="button" className="btn-secondary" onClick={onBack} disabled={isSubmitting}>
          Back to Edit
        </button>
        <button type="button" className="btn-primary" onClick={onSubmit} disabled={isSubmitting}>
          {isSubmitting ? 'Submitting...' : 'Submit Nama Log'}
        </button>
      </div>
    </section>
  );
};
