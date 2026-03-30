interface SpeechRecognitionResultAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionResultAlternative;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultLike[];
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface BrowserWindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
}

export interface BrowserSpeechTranscriberCallbacks {
  onInterimResult?: (text: string) => void;
  onFinalResult?: (text: string, confidence: number) => void;
  onError?: (message: string) => void;
  onEnded?: () => void;
}

export interface BrowserSpeechTranscriber {
  start: () => void;
  stop: () => void;
}

export const isBrowserSpeechRecognitionSupported = (): boolean => {
  if (typeof window === 'undefined') return false;
  const speechWindow = window as BrowserWindowWithSpeech;
  return Boolean(speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition);
};

export const createBrowserSpeechTranscriber = (
  callbacks: BrowserSpeechTranscriberCallbacks
): BrowserSpeechTranscriber | null => {
  if (typeof window === 'undefined') return null;

  const speechWindow = window as BrowserWindowWithSpeech;
  const SpeechCtor = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
  if (!SpeechCtor) return null;

  const recognition = new SpeechCtor();
  recognition.lang = 'en-US';
  recognition.continuous = true;
  recognition.interimResults = true;

  recognition.onresult = (event) => {
    let interimText = '';
    let finalText = '';
    let confidenceAccumulator = 0;
    let confidenceCount = 0;

    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const alt = result[0];
      if (!alt) continue;

      if (result.isFinal) {
        finalText += `${alt.transcript} `;
        confidenceAccumulator += Number.isFinite(alt.confidence) ? alt.confidence : 0;
        confidenceCount += 1;
      } else {
        interimText += `${alt.transcript} `;
      }
    }

    if (interimText.trim()) {
      callbacks.onInterimResult?.(interimText.trim());
    }

    if (finalText.trim()) {
      const averageConfidence =
        confidenceCount > 0 ? confidenceAccumulator / confidenceCount : 0.6;
      callbacks.onFinalResult?.(finalText.trim(), averageConfidence);
    }
  };

  recognition.onerror = (event) => {
    callbacks.onError?.(event.error || 'Speech recognition failed.');
  };

  recognition.onend = () => callbacks.onEnded?.();

  return {
    start: () => recognition.start(),
    stop: () => recognition.stop()
  };
};
