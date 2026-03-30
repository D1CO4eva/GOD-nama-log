import type { NamaLogErrors, NamaLogFields, RequiredNamaField } from '@/types';

const REQUIRED_FIELDS: RequiredNamaField[] = ['name', 'state', 'timeChanted', 'namaChanted'];

export const validateNamaLogFields = (fields: NamaLogFields): NamaLogErrors => {
  const errors: NamaLogErrors = {};

  for (const field of REQUIRED_FIELDS) {
    if (!fields[field].trim()) {
      errors[field] = 'This field is required.';
    }
  }

  const namaCount = Number(fields.namaChanted);
  if (!/^\d+$/.test(fields.namaChanted.trim()) || !Number.isFinite(namaCount) || namaCount <= 0) {
    errors.namaChanted = 'Enter Nama Chanted as a positive whole number.';
  }

  if (fields.namaCountDelta !== undefined) {
    if (!Number.isFinite(fields.namaCountDelta) || fields.namaCountDelta <= 0) {
      errors.namaCountDelta = 'Nama count must be a positive number if provided.';
    }
  }

  return errors;
};
