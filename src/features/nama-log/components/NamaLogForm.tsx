import React from 'react';
import type { NamaLogErrors, NamaLogFields, ParsedNamaResult, RequiredNamaField } from '@/types';

interface NamaLogFormProps {
  fields: NamaLogFields;
  errors: NamaLogErrors;
  parseResult: ParsedNamaResult | null;
  onFieldChange: (field: keyof NamaLogFields, value: string) => void;
  onReview: () => void;
  isReviewDisabled: boolean;
}

const CONFIDENCE_LABEL: Record<'high' | 'medium' | 'low', string> = {
  high: 'High confidence',
  medium: 'Medium confidence',
  low: 'Low confidence'
};

const confidenceLevel = (score: number): 'high' | 'medium' | 'low' => {
  if (score >= 0.85) return 'high';
  if (score >= 0.65) return 'medium';
  return 'low';
};

const renderConfidence = (field: RequiredNamaField, parseResult: ParsedNamaResult | null) => {
  if (!parseResult) return null;
  const confidence = parseResult.fields[field].confidence;
  if (!confidence) return null;
  const level = confidenceLevel(confidence);
  return <span className={`confidence-chip ${level}`}>{CONFIDENCE_LABEL[level]}</span>;
};

export const NamaLogForm: React.FC<NamaLogFormProps> = ({
  fields,
  errors,
  parseResult,
  onFieldChange,
  onReview,
  isReviewDisabled
}) => {
  return (
    <section className="panel">
      <header className="panel-header">
        <h3>Nama Log Details</h3>
        <p>Confirm or edit each field before review.</p>
      </header>

      <div className="form-grid">
        <label>
          Name
          {renderConfidence('name', parseResult)}
          <input
            type="text"
            value={fields.name}
            onChange={(event) => onFieldChange('name', event.target.value)}
            placeholder="e.g. Ramesh"
          />
          {errors.name && <span className="field-error">{errors.name}</span>}
        </label>

        <label>
          State
          {renderConfidence('state', parseResult)}
          <input
            type="text"
            value={fields.state}
            onChange={(event) => onFieldChange('state', event.target.value.toUpperCase())}
            placeholder="e.g. GA"
            maxLength={2}
          />
          {errors.state && <span className="field-error">{errors.state}</span>}
        </label>

        <label>
          Time Chanted
          {renderConfidence('timeChanted', parseResult)}
          <input
            type="text"
            value={fields.timeChanted}
            onChange={(event) => onFieldChange('timeChanted', event.target.value)}
            placeholder="e.g. 45 minutes"
          />
          {errors.timeChanted && <span className="field-error">{errors.timeChanted}</span>}
        </label>

        <label>
          Nama Chanted (Count)
          {renderConfidence('namaChanted', parseResult)}
          <input
            type="number"
            min={1}
            step={1}
            value={fields.namaChanted}
            onChange={(event) => onFieldChange('namaChanted', event.target.value.replace(/[^\d]/g, ''))}
            placeholder="e.g. 108"
          />
          {errors.namaChanted && <span className="field-error">{errors.namaChanted}</span>}
        </label>
      </div>

      <div className="button-row form-action-row">
        <button type="button" className="btn-primary" onClick={onReview} disabled={isReviewDisabled}>
          Review Submission
        </button>
      </div>
    </section>
  );
};
