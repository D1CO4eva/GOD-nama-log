import { ensureNamaLogsScriptUrl } from '@/config/env';
import { assertValidSession } from './authService';
import type { NamaCountTotalResponse, NamaLogSubmissionPayload, NamaLogSubmissionResponse } from '@/types';
import { postJson } from './httpClient';

export const submitNamaLog = async (
  payload: Omit<NamaLogSubmissionPayload, 'action' | 'token'>
): Promise<NamaLogSubmissionResponse> => {
  const session = assertValidSession();
  const url = ensureNamaLogsScriptUrl();

  const response = await postJson<NamaLogSubmissionResponse>(
    url,
    {
      action: 'submitNamaLog',
      token: session.token,
      idempotencyKey: payload.idempotencyKey,
      log: payload.log
    }
  );

  if (!response.success) {
    throw new Error(response.message || 'Failed to submit Nama log.');
  }

  return response;
};

export const getNamaCountTotal = async (userKeyHash: string): Promise<number> => {
  const session = assertValidSession();
  const url = ensureNamaLogsScriptUrl();
  const response = await postJson<NamaCountTotalResponse>(
    url,
    {
      action: 'getNamaCountTotal',
      token: session.token,
      userKeyHash
    }
  );

  if (!response.success) {
    throw new Error(response.message || 'Failed to fetch cumulative Nama count.');
  }

  if (typeof response.namaCountDeltaTotal !== 'number' || !Number.isFinite(response.namaCountDeltaTotal)) {
    throw new Error('Cumulative Nama count response is missing `namaCountDeltaTotal`.');
  }

  return response.namaCountDeltaTotal;
};
