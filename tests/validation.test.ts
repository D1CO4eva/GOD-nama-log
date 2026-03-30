import { describe, expect, it } from 'vitest';
import { validateNamaLogFields } from '../src/lib/validation';

describe('validateNamaLogFields', () => {
  it('requires all core fields', () => {
    const errors = validateNamaLogFields({
      name: '',
      state: '',
      timeChanted: '',
      namaChanted: ''
    });

    expect(errors.name).toBeTruthy();
    expect(errors.state).toBeTruthy();
    expect(errors.timeChanted).toBeTruthy();
    expect(errors.namaChanted).toBeTruthy();
  });

  it('accepts valid fields and optional positive count', () => {
    const errors = validateNamaLogFields({
      name: 'Ramesh',
      state: 'GA',
      timeChanted: '45 minutes',
      namaChanted: '108',
      namaCountDelta: 108
    });

    expect(Object.keys(errors)).toHaveLength(0);
  });

  it('rejects non-numeric Nama Chanted', () => {
    const errors = validateNamaLogFields({
      name: 'Anita',
      state: 'TX',
      timeChanted: '1 hour',
      namaChanted: 'Hare Krishna'
    });

    expect(errors.namaChanted).toBeTruthy();
  });

  it('rejects invalid optional count', () => {
    const errors = validateNamaLogFields({
      name: 'Anita',
      state: 'TX',
      timeChanted: '1 hour',
      namaChanted: '72',
      namaCountDelta: 0
    });

    expect(errors.namaCountDelta).toBeTruthy();
  });
});
