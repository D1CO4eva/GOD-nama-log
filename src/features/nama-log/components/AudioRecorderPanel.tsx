import React, { useEffect, useRef, useState } from 'react';
import {
  createBrowserSpeechTranscriber,
  isBrowserSpeechRecognitionSupported,
  type BrowserSpeechTranscriber
} from '@/services/transcriptionService';

interface AudioRecorderPanelProps {
  transcript: string;
  onTranscriptChange: (value: string) => void;
  onParseTranscript: () => void;
  parseDisabled: boolean;
}

export const AudioRecorderPanel: React.FC<AudioRecorderPanelProps> = ({
  transcript,
  onTranscriptChange,
  onParseTranscript,
  parseDisabled
}) => {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const speechRef = useRef<BrowserSpeechTranscriber | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState('');
  const [error, setError] = useState('');
  const [interimText, setInterimText] = useState('');
  const [speechSupported] = useState(isBrowserSpeechRecognitionSupported);

  const cleanupStream = () => {
    if (!streamRef.current) return;
    for (const track of streamRef.current.getTracks()) {
      track.stop();
    }
    streamRef.current = null;
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (speechRef.current) {
      speechRef.current.stop();
      speechRef.current = null;
    }
    cleanupStream();
    setIsRecording(false);
  };

  const startRecording = async () => {
    setError('');
    setInterimText('');

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Your browser does not support microphone recording.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        if (!chunksRef.current.length) return;
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const nextUrl = URL.createObjectURL(blob);
        setAudioUrl((previous) => {
          if (previous) URL.revokeObjectURL(previous);
          return nextUrl;
        });
      };

      if (speechSupported) {
        speechRef.current = createBrowserSpeechTranscriber({
          onInterimResult: (text) => setInterimText(text),
          onFinalResult: (text) => {
            onTranscriptChange(transcript ? `${transcript} ${text}`.trim() : text);
            setInterimText('');
          },
          onError: (message) => setError(`Speech recognition issue: ${message}`),
          onEnded: () => setInterimText('')
        });
      }

      recorder.start(250);
      speechRef.current?.start();
      setIsRecording(true);
    } catch (recordingError) {
      cleanupStream();
      setError(
        recordingError instanceof Error
          ? recordingError.message
          : 'Unable to access microphone. Please check permissions.'
      );
      setIsRecording(false);
    }
  };

  useEffect(() => {
    return () => {
      stopRecording();
      setAudioUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return '';
      });
    };
  }, []);

  return (
    <section className="panel">
      <header className="panel-header">
        <h3>Audio Recording & Transcription</h3>
        <p>Record your chanting update, then parse and verify the numeric Nama count before submission.</p>
      </header>

      <div className="button-row">
        {!isRecording && (
          <button type="button" className="btn-primary" onClick={startRecording}>
            Start Recording
          </button>
        )}
        {isRecording && (
          <button type="button" className="btn-danger" onClick={stopRecording}>
            Stop Recording
          </button>
        )}
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            onTranscriptChange('');
            setInterimText('');
          }}
          disabled={!transcript}
        >
          Clear Transcript
        </button>
      </div>

      {audioUrl && (
        <div className="audio-preview">
          <p>Recording preview</p>
          <audio controls src={audioUrl} />
        </div>
      )}

      {!speechSupported && (
        <div className="warning-banner">
          Browser speech recognition is not supported here. You can still record audio and enter transcript text manually.
        </div>
      )}

      {interimText && <p className="muted-note">Listening: {interimText}</p>}

      <label className="input-label">
        Transcript Text
        <textarea
          rows={5}
          value={transcript}
          onChange={(event) => onTranscriptChange(event.target.value)}
          placeholder="Transcription text appears here. You can edit it before parsing."
        />
      </label>

      {error && <div className="error-banner">{error}</div>}

      <div className="button-row form-action-row">
        <button
          type="button"
          className="btn-primary"
          onClick={onParseTranscript}
          disabled={parseDisabled}
        >
          Parse Transcript
        </button>
      </div>
    </section>
  );
};
