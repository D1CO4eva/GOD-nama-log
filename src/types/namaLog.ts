export type SubmissionMode = 'audio' | 'manual';

export interface NamaLogFields {
  name: string;
  state: string;
  timeChanted: string;
  namaChanted: string;
  namaCountDelta?: number;
}

export type RequiredNamaField = 'name' | 'state' | 'timeChanted' | 'namaChanted';

export type NamaLogErrors = Partial<Record<RequiredNamaField | 'namaCountDelta', string>>;

export interface ParsedFieldResult {
  value: string;
  confidence: number;
  reason: string;
}

export interface ParsedNamaResult {
  fields: Record<RequiredNamaField, ParsedFieldResult>;
  normalizedTranscript: string;
  missingFields: RequiredNamaField[];
  weakFields: RequiredNamaField[];
  overallConfidence: number;
}

export interface TranscriptionResult {
  transcript: string;
  engine: 'webspeech' | 'manual';
  confidence: number;
}

export interface NamaLogSubmissionPayload {
  action: 'submitNamaLog';
  token: string;
  idempotencyKey: string;
  log: {
    mode: SubmissionMode;
    fields: NamaLogFields;
    transcriptRaw?: string;
    parserSummary?: {
      overallConfidence: number;
      weakFields: RequiredNamaField[];
      missingFields: RequiredNamaField[];
    };
  };
}

export interface NamaLogSubmissionResponse {
  success: boolean;
  message?: string;
  result?: {
    createdLog: boolean;
    updatedUserTotal: number;
    userKeyHash: string;
  };
}

export interface NamaCountTotalResponse {
  success: boolean;
  message?: string;
  userKeyHash?: string;
  username?: string;
  namaCountDeltaTotal?: number;
}
