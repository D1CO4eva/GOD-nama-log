import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { APP_CONFIG } from '@/config/env';
import { createIdempotencyKey } from '@/lib/idempotency';
import { validateNamaLogFields } from '@/lib/validation';
import { useAuth } from '@/features/auth/AuthContext';
import { ApiError } from '@/services/httpClient';
import { deriveNamaCountDelta, parseTranscriptToNamaFields } from '@/services/parserService';
import { getNamaCountTotal, submitNamaLog } from '@/services/namaApiService';
import type { NamaLogFields, NamaLogErrors, ParsedNamaResult, SubmissionMode } from '@/types';
import { AudioRecorderPanel } from './components/AudioRecorderPanel';
import { NamaLogForm } from './components/NamaLogForm';
import { ReviewCard } from './components/ReviewCard';

const EMPTY_FIELDS: NamaLogFields = {
  name: '',
  state: '',
  timeChanted: '',
  namaChanted: ''
};

interface NamaLogPageProps {
  mode: SubmissionMode;
}

export const NamaLogPage: React.FC<NamaLogPageProps> = ({ mode }) => {
  const { session, logout } = useAuth();
  const navigate = useNavigate();
  const [transcript, setTranscript] = useState('');
  const [fields, setFields] = useState<NamaLogFields>(EMPTY_FIELDS);
  const [errors, setErrors] = useState<NamaLogErrors>({});
  const [parseResult, setParseResult] = useState<ParsedNamaResult | null>(null);
  const [parseMessage, setParseMessage] = useState('');
  const [isReviewing, setIsReviewing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [namaCountTotal, setNamaCountTotal] = useState<number>(0);
  const [isNamaCountLoading, setIsNamaCountLoading] = useState(false);
  const [namaCountError, setNamaCountError] = useState('');

  const derivedCountPreview = useMemo(() => deriveNamaCountDelta(fields), [fields]);

  useEffect(() => {
    setErrors({});
    setParseMessage('');
    setSubmitError('');
    setSuccessMessage('');
    setIsReviewing(false);

    if (mode === 'manual') {
      setParseResult(null);
      setTranscript('');
    }
  }, [mode]);

  const loadNamaCountTotal = useCallback(async () => {
    if (!session?.user.userKeyHash) {
      setNamaCountTotal(0);
      return;
    }

    setIsNamaCountLoading(true);
    setNamaCountError('');
    try {
      const total = await getNamaCountTotal(session.user.userKeyHash);
      setNamaCountTotal(total);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        logout();
        navigate('/login', { replace: true });
        return;
      }
      setNamaCountError(error instanceof Error ? error.message : 'Unable to load cumulative Nama total.');
    } finally {
      setIsNamaCountLoading(false);
    }
  }, [logout, navigate, session?.user.userKeyHash]);

  useEffect(() => {
    void loadNamaCountTotal();
  }, [loadNamaCountTotal]);

  const resetDraft = () => {
    setFields(EMPTY_FIELDS);
    setTranscript('');
    setErrors({});
    setParseResult(null);
    setParseMessage('');
    setIsReviewing(false);
    setSubmitError('');
  };

  const handleParseTranscript = () => {
    setParseMessage('');
    if (!transcript.trim()) {
      setParseMessage('Transcript is empty. Record speech or enter transcript text first.');
      return;
    }

    const parsed = parseTranscriptToNamaFields(transcript);
    setParseResult(parsed);
    setFields({
      name: parsed.fields.name.value || fields.name,
      state: parsed.fields.state.value || fields.state,
      timeChanted: parsed.fields.timeChanted.value || fields.timeChanted,
      namaChanted: parsed.fields.namaChanted.value || fields.namaChanted
    });
    setErrors({});

    if (parsed.missingFields.length || parsed.weakFields.length) {
      setParseMessage(
        'Some fields have low confidence or are missing. Please review and correct them before submission.'
      );
      return;
    }
    setParseMessage('Transcript parsed successfully. Please confirm the extracted values.');
  };

  const updateField = (field: keyof NamaLogFields, value: string) => {
    setFields((current) => ({ ...current, [field]: value }));
    if (errors[field as keyof NamaLogErrors]) {
      setErrors((current) => {
        const next = { ...current };
        delete next[field as keyof NamaLogErrors];
        return next;
      });
    }
  };

  const handleReview = () => {
    const validationErrors = validateNamaLogFields(fields);
    setErrors(validationErrors);
    setSubmitError('');
    if (Object.keys(validationErrors).length > 0) {
      return;
    }
    setIsReviewing(true);
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setSubmitError('');
    setSuccessMessage('');

    try {
      const response = await submitNamaLog({
        idempotencyKey: createIdempotencyKey(),
        log: {
          mode,
          fields: {
            ...fields,
            namaCountDelta: deriveNamaCountDelta(fields)
          },
          transcriptRaw: mode === 'audio' ? transcript.trim() : '',
          parserSummary: parseResult
            ? {
                overallConfidence: parseResult.overallConfidence,
                weakFields: parseResult.weakFields,
                missingFields: parseResult.missingFields
              }
            : undefined
        }
      });

      setSuccessMessage(
        response.message ||
          `Nama log submitted. Updated cumulative Nama Count: ${response.result?.updatedUserTotal ?? 'N/A'}`
      );
      setNamaCountTotal(Number(response.result?.updatedUserTotal) || 0);
      setNamaCountError('');
      resetDraft();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        logout();
        navigate('/login', { replace: true });
        return;
      }
      setSubmitError(error instanceof Error ? error.message : 'Submission failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page-surface">
      <header className="top-bar">
        <div>
          <h1>{APP_CONFIG.appName}</h1>
          <p>
            Signed in as <strong>{session?.user.username || 'User'}</strong>
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={logout}>
          Log Out
        </button>
      </header>

      <main className="content-shell">
        <section className="panel">
          <header className="panel-header">
            <h2>{mode === 'audio' ? 'Submit Nama Log (Audio)' : 'Submit Nama Log (Manual)'}</h2>
            <p>Chant tracked: Hare Rama Hare Rama Rama Rama Hare Hare Hare Krishna Hare Krishna Krishna Hare Hare.</p>
            <p>Enter only the total numeric count for Nama Chanted.</p>
          </header>
          <nav className="mode-nav" aria-label="Nama submission mode pages">
            <NavLink to="/log/audio" className={({ isActive }) => (isActive ? 'mode-nav-link mode-active' : 'mode-nav-link')}>
              Record Audio
            </NavLink>
            <NavLink to="/log/manual" className={({ isActive }) => (isActive ? 'mode-nav-link mode-active' : 'mode-nav-link')}>
              Enter Manually
            </NavLink>
          </nav>
        </section>

        <section className="panel compact-panel">
          <p>
            Your Cumulative Nama Chanted:{' '}
            <strong>{isNamaCountLoading ? 'Loading...' : namaCountTotal}</strong>
          </p>
          {namaCountError && <p className="field-error">{namaCountError}</p>}
        </section>

        {mode === 'audio' && (
          <AudioRecorderPanel
            transcript={transcript}
            onTranscriptChange={setTranscript}
            onParseTranscript={handleParseTranscript}
            parseDisabled={!transcript.trim() || isSubmitting}
          />
        )}

        {parseMessage && <div className="info-banner">{parseMessage}</div>}

        {!isReviewing && (
          <NamaLogForm
            fields={fields}
            errors={errors}
            parseResult={mode === 'audio' ? parseResult : null}
            onFieldChange={updateField}
            onReview={handleReview}
            isReviewDisabled={isSubmitting}
          />
        )}

        {isReviewing && (
          <ReviewCard
            mode={mode}
            fields={{ ...fields, namaCountDelta: derivedCountPreview }}
            transcript={transcript}
            isSubmitting={isSubmitting}
            submitError={submitError}
            onBack={() => {
              setSubmitError('');
              setIsReviewing(false);
            }}
            onSubmit={handleSubmit}
          />
        )}

        {successMessage && (
          <section className="panel success-panel">
            <h3>Submission Complete</h3>
            <p>{successMessage}</p>
          </section>
        )}
      </main>
    </div>
  );
};
