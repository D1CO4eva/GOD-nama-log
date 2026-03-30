import { describe, expect, it } from 'vitest';
import {
  deriveNamaCountDelta,
  parseDurationToMinutes,
  parseTranscriptToNamaFields
} from '../src/services/parserService';

describe('parseTranscriptToNamaFields', () => {
  it('parses spoken sentence format with explicit intro', () => {
    const result = parseTranscriptToNamaFields(
      'My name is Ramesh from Georgia. I chanted 108 times for 45 minutes.'
    );

    expect(result.fields.name.value).toBe('Ramesh');
    expect(result.fields.state.value).toBe('GA');
    expect(result.fields.timeChanted.value.toLowerCase()).toContain('45');
    expect(result.fields.namaChanted.value).toBe('108');
  });

  it('parses comma separated short format', () => {
    const result = parseTranscriptToNamaFields('Anita, Texas, 30 minutes, 216');

    expect(result.fields.name.value).toBe('Anita');
    expect(result.fields.state.value).toBe('TX');
    expect(result.fields.timeChanted.value.toLowerCase()).toContain('30');
    expect(result.fields.namaChanted.value).toBe('216');
  });

  it('does not swallow chanting sentence into name and parses "about an hour"', () => {
    const result = parseTranscriptToNamaFields(
      'Anirudh and I chanted for about an hour from Georgia and chanted 200 namas.'
    );

    expect(result.fields.name.value).toBe('Anirudh');
    expect(result.fields.state.value).toBe('GA');
    expect(result.fields.timeChanted.value).toBe('1 hour');
    expect(result.fields.namaChanted.value).toBe('200');
  });

  it('keeps name focused with explicit intro followed by chanting details', () => {
    const result = parseTranscriptToNamaFields(
      'My name is Anirudh and I chanted for about one hour and completed 108 namas.'
    );

    expect(result.fields.name.value).toBe('Anirudh');
    expect(result.fields.timeChanted.value).toBe('1 hour');
    expect(result.fields.namaChanted.value).toBe('108');
  });

  it('supports greeting prefixes before explicit intro', () => {
    const result = parseTranscriptToNamaFields(
      'Hi this is Anirudh from Georgia and I chanted 108 namas for one hour.'
    );

    expect(result.fields.name.value).toBe('Anirudh');
    expect(result.fields.state.value).toBe('GA');
    expect(result.fields.timeChanted.value).toBe('1 hour');
    expect(result.fields.namaChanted.value).toBe('108');
  });

  it('does not treat pronoun-only lead as a name', () => {
    const result = parseTranscriptToNamaFields(
      'I chanted 108 namas for one hour from Georgia.'
    );

    expect(result.fields.name.value).toBe('');
    expect(result.fields.state.value).toBe('GA');
    expect(result.fields.timeChanted.value).toBe('1 hour');
    expect(result.fields.namaChanted.value).toBe('108');
  });
});

describe('duration and derived count helpers', () => {
  it('supports word-based durations', () => {
    expect(parseDurationToMinutes('one hour')).toBe(60);
    expect(parseDurationToMinutes('about an hour')).toBe(60);
    expect(parseDurationToMinutes('forty five minutes')).toBe(45);
  });

  it('derives nama count from explicit count', () => {
    expect(
      deriveNamaCountDelta({
        name: 'A',
        state: 'GA',
        timeChanted: '45 minutes',
        namaChanted: '108'
      })
    ).toBe(108);

    expect(
      deriveNamaCountDelta({
        name: 'A',
        state: 'GA',
        timeChanted: '30 minutes',
        namaChanted: '200',
        namaCountDelta: 250
      })
    ).toBe(250);

    expect(
      deriveNamaCountDelta({
        name: 'A',
        state: 'GA',
        timeChanted: 'unknown',
        namaChanted: ''
      })
    ).toBe(0);
  });
});
