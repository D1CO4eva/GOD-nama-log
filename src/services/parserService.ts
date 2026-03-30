import type {
  NamaLogFields,
  ParsedFieldResult,
  ParsedNamaResult,
  RequiredNamaField
} from '@/types';

const FIELD_KEYS: RequiredNamaField[] = ['name', 'state', 'timeChanted', 'namaChanted'];

const STATE_BY_NAME: Record<string, string> = {
  alabama: 'AL',
  alaska: 'AK',
  arizona: 'AZ',
  arkansas: 'AR',
  california: 'CA',
  colorado: 'CO',
  connecticut: 'CT',
  delaware: 'DE',
  florida: 'FL',
  georgia: 'GA',
  hawaii: 'HI',
  idaho: 'ID',
  illinois: 'IL',
  indiana: 'IN',
  iowa: 'IA',
  kansas: 'KS',
  kentucky: 'KY',
  louisiana: 'LA',
  maine: 'ME',
  maryland: 'MD',
  massachusetts: 'MA',
  michigan: 'MI',
  minnesota: 'MN',
  mississippi: 'MS',
  missouri: 'MO',
  montana: 'MT',
  nebraska: 'NE',
  nevada: 'NV',
  'new hampshire': 'NH',
  'new jersey': 'NJ',
  'new mexico': 'NM',
  'new york': 'NY',
  'north carolina': 'NC',
  'north dakota': 'ND',
  ohio: 'OH',
  oklahoma: 'OK',
  oregon: 'OR',
  pennsylvania: 'PA',
  'rhode island': 'RI',
  'south carolina': 'SC',
  'south dakota': 'SD',
  tennessee: 'TN',
  texas: 'TX',
  utah: 'UT',
  vermont: 'VT',
  virginia: 'VA',
  washington: 'WA',
  'west virginia': 'WV',
  wisconsin: 'WI',
  wyoming: 'WY'
};

const TOKEN_NUMBER: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90
};

const NUMBER_WORD_PATTERN = Object.keys(TOKEN_NUMBER).join('|');

const DURATION_FILLER_TOKENS = new Set([
  'about',
  'around',
  'approximately',
  'approx',
  'roughly',
  'just',
  'almost',
  'nearly',
  'for',
  'like'
]);

const DURATION_ARTICLE_TOKENS = new Set(['a', 'an']);

const INVALID_NAME_TOKENS = new Set([
  'i',
  "i'm",
  'im',
  'me',
  'we',
  'us',
  'my',
  'name',
  'this',
  'that',
  'and',
  'from',
  'in',
  'for',
  'about',
  'around',
  'approximately',
  'roughly',
  'state'
]);

const NAME_ACTION_TOKEN_PATTERN =
  /\b(chanted|chanting|nama|namas|times?|rounds?|hours?|hrs?|minutes?|mins?)\b/i;

const cleanText = (text: string): string =>
  text
    .replace(/\s+/g, ' ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .trim();

const titleCase = (value: string): string =>
  value
    .split(' ')
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase() || ''}${part.slice(1).toLowerCase()}`)
    .join(' ');

const wordsToNumber = (raw: string): number | null => {
  const text = raw.toLowerCase().replace(/-/g, ' ').trim();
  if (!text) return null;

  const directNumber = Number(text);
  if (Number.isFinite(directNumber)) return directNumber;

  const tokens = text
    .split(/\s+/)
    .filter(Boolean)
    .filter((token) => !DURATION_FILLER_TOKENS.has(token));
  if (!tokens.length) return null;

  if (tokens.length === 1 && DURATION_ARTICLE_TOKENS.has(tokens[0])) {
    return 1;
  }

  let total = 0;
  let current = 0;

  for (const token of tokens) {
    if (token === 'and') continue;
    if (token === 'hundred') {
      current = (current || 1) * 100;
      continue;
    }
    if (token === 'thousand') {
      total += (current || 1) * 1000;
      current = 0;
      continue;
    }
    const value = TOKEN_NUMBER[token];
    if (value === undefined) {
      return null;
    }
    current += value;
  }

  return total + current;
};

const detectState = (transcript: string): ParsedFieldResult => {
  const normalized = transcript.toLowerCase();

  const fromMatch = normalized.match(/\bfrom\s+([a-z ]{2,30})/);
  if (fromMatch) {
    const fromCandidate = fromMatch[1].trim().replace(/[.,]+$/, '');
    if (STATE_BY_NAME[fromCandidate]) {
      return {
        value: STATE_BY_NAME[fromCandidate],
        confidence: 0.95,
        reason: 'Matched pattern "from <state>".'
      };
    }
  }

  for (const [stateName, abbreviation] of Object.entries(STATE_BY_NAME)) {
    const pattern = new RegExp(`\\b${stateName}\\b`, 'i');
    if (pattern.test(normalized)) {
      return {
        value: abbreviation,
        confidence: 0.9,
        reason: `Matched state name "${titleCase(stateName)}".`
      };
    }
  }

  const abbrMatch = transcript.match(/\b([A-Za-z]{2})\b/);
  if (abbrMatch) {
    const normalizedAbbr = abbrMatch[1].toUpperCase();
    if (Object.values(STATE_BY_NAME).includes(normalizedAbbr)) {
      return {
        value: normalizedAbbr,
        confidence: 0.7,
        reason: 'Matched two-letter state abbreviation.'
      };
    }
  }

  return { value: '', confidence: 0, reason: 'No reliable state match found.' };
};

const detectName = (transcript: string): ParsedFieldResult => {
  const normalizedTranscript = cleanText(
    transcript.replace(/^(?:hi|hello|hey)\b[\s,.:;-]*/i, '')
  );

  const patterns = [
    /\bname\s*(?:is|:)\s+([a-z][a-z\s'-]{1,80}?)(?=\s+(?:from|in|i\s+chanted|chanted|chanting|for|about|around|approximately|roughly|nama|namas|times?|rounds?|hours?|hrs?|minutes?|mins?|state)\b|[.,;]|$)/i,
    /\bmy name is\s+([a-z][a-z\s'-]{1,60}?)(?=\s+(?:from|in|i\s+chanted|chanted|chanting|for|about|around|approximately|roughly|nama|namas|times?|rounds?|hours?|hrs?|minutes?|mins?)\b|[.,;]|$)/i,
    /\bthis is\s+([a-z][a-z\s'-]{1,60}?)(?=\s+(?:from|in|i\s+chanted|chanted|chanting|for|about|around|approximately|roughly|nama|namas|times?|rounds?|hours?|hrs?|minutes?|mins?)\b|[.,;]|$)/i,
    /\bi am\s+([a-z][a-z\s'-]{1,60}?)(?=\s+(?:from|in|i\s+chanted|chanted|chanting|for|about|around|approximately|roughly|nama|namas|times?|rounds?|hours?|hrs?|minutes?|mins?)\b|[.,;]|$)/i,
    /\bi'm\s+([a-z][a-z\s'-]{1,60}?)(?=\s+(?:from|in|i\s+chanted|chanted|chanting|for|about|around|approximately|roughly|nama|namas|times?|rounds?|hours?|hrs?|minutes?|mins?)\b|[.,;]|$)/i
  ];

  const sanitizeNameCandidate = (raw: string): string => {
    let candidate = cleanText(raw)
      .replace(
        /\b(and\s+i(?:\s+chanted)?|i\s+chanted|chanted|chanting|for|about|around|approximately|roughly|nama|namas|times?|rounds?|hours?|hrs?|minutes?|mins?|from|in|state)\b.*$/i,
        ''
      )
      .replace(/\b(and|from|in)\s*$/i, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    candidate = candidate.replace(/\b(and\s+i|i)\b.*$/i, '').trim();
    if (!candidate) return '';

    const tokens = candidate
      .split(/\s+/)
      .map((token) => token.trim())
      .filter(Boolean);
    if (!tokens.length) return '';

    const tokenCount = tokens.length;
    if (tokenCount > 4) return '';
    if (NAME_ACTION_TOKEN_PATTERN.test(candidate)) return '';
    if (INVALID_NAME_TOKENS.has(tokens[0].toLowerCase())) return '';
    if (tokens.some((token) => INVALID_NAME_TOKENS.has(token.toLowerCase()))) return '';
    if (tokens.some((token) => !/^[a-z][a-z'-]*$/i.test(token))) return '';
    return candidate;
  };

  for (const pattern of patterns) {
    const match = normalizedTranscript.match(pattern);
    if (match?.[1]) {
      const candidate = sanitizeNameCandidate(match[1]);
      if (candidate) {
        return {
          value: titleCase(candidate),
          confidence: 0.92,
          reason: `Matched "${pattern.source}" pattern.`
        };
      }
    }
  }

  const sentenceLead = normalizedTranscript.match(
    /^([a-z][a-z\s'-]{1,60}?)(?=\s+(?:and\s+i\s+chanted|i\s+chanted|chanted|from|in|for|about|around|approximately|roughly|nama|namas|\d|one|two|three|four|five|six|seven|eight|nine|ten)\b|[.,;]|$)/i
  );
  if (sentenceLead?.[1]) {
    const candidate = sanitizeNameCandidate(sentenceLead[1]);
    if (candidate) {
      return {
        value: titleCase(candidate),
        confidence: 0.72,
        reason: 'Used leading sentence segment before chanting details.'
      };
    }
  }

  const commaSegment = normalizedTranscript.split(',')[0]?.trim();
  if (commaSegment && /^[a-z][a-z\s'-]{1,40}$/i.test(commaSegment)) {
    const candidate = sanitizeNameCandidate(commaSegment);
    if (!candidate) {
      return { value: '', confidence: 0, reason: 'No reliable name match found.' };
    }
    return {
      value: titleCase(candidate),
      confidence: 0.65,
      reason: 'Used leading segment before first comma.'
    };
  }

  return { value: '', confidence: 0, reason: 'No reliable name match found.' };
};

const detectTime = (transcript: string): ParsedFieldResult => {
  const lower = transcript.toLowerCase();

  const numericPattern =
    /\b(\d+(?:\.\d+)?)\s*(hour|hours|hr|hrs|minute|minutes|min|mins)\b(?:\s*(?:and|,)?\s*(\d+)\s*(minute|minutes|min|mins))?/i;
  const numericMatch = transcript.match(numericPattern);
  if (numericMatch) {
    const primaryValue = Number(numericMatch[1]);
    const primaryUnit = numericMatch[2].toLowerCase();
    const secondaryValue = numericMatch[3] ? Number(numericMatch[3]) : 0;

    const totalMinutes =
      (primaryUnit.startsWith('h') ? primaryValue * 60 : primaryValue) + secondaryValue;
    const normalized =
      totalMinutes % 60 === 0
        ? `${totalMinutes / 60} hour${totalMinutes === 60 ? '' : 's'}`
        : `${totalMinutes} minutes`;

    return {
      value: normalized,
      confidence: 0.95,
      reason: 'Matched explicit numeric duration.'
    };
  }

  const wordDurationPattern = new RegExp(
    `\\b((?:(?:about|around|approximately|approx|roughly|just|almost|nearly|for|and|a|an|${NUMBER_WORD_PATTERN})(?:\\s|-)?){1,8})\\s+(hour|hours|hr|hrs|minute|minutes|min|mins)\\b`,
    'i'
  );
  const wordDuration = lower.match(wordDurationPattern);
  if (wordDuration) {
    const parsedNumber = wordsToNumber(wordDuration[1]);
    if (parsedNumber !== null) {
      const minutes = wordDuration[2].startsWith('h') ? parsedNumber * 60 : parsedNumber;
      return {
        value: minutes % 60 === 0 ? `${minutes / 60} hour${minutes === 60 ? '' : 's'}` : `${minutes} minutes`,
        confidence: 0.82,
        reason: 'Matched duration with number words.'
      };
    }
  }

  return { value: '', confidence: 0, reason: 'No reliable duration match found.' };
};

export const parseDurationToMinutes = (duration: string): number | null => {
  const lower = duration.toLowerCase().trim();
  if (!lower) return null;

  const numeric = lower.match(/(\d+(?:\.\d+)?)\s*(hour|hours|hr|hrs|minute|minutes|min|mins)/);
  if (numeric) {
    const value = Number(numeric[1]);
    const isHours = numeric[2].startsWith('h');
    return Math.round(isHours ? value * 60 : value);
  }

  const words = lower.match(/([a-z\s-]+)\s*(hour|hours|hr|hrs|minute|minutes|min|mins)/);
  if (words) {
    const value = wordsToNumber(words[1]);
    if (value !== null) {
      return words[2].startsWith('h') ? value * 60 : value;
    }
  }

  return null;
};

const firstPositiveIntegerFromText = (text: string): number | null => {
  const numericMatch = text.match(/\b(\d{1,9})\b/);
  if (numericMatch) {
    const value = Number(numericMatch[1]);
    return value > 0 ? value : null;
  }

  const wordsMatch = text.match(/\b((?:[a-z]+(?:\s|-)?)+)\b/gi);
  if (!wordsMatch) return null;
  for (const phrase of wordsMatch) {
    const parsed = wordsToNumber(phrase);
    if (parsed !== null && parsed > 0) {
      return parsed;
    }
  }
  return null;
};

const detectNama = (transcript: string): ParsedFieldResult => {
  const patterns = [
    /\bnama(?:\s+count|\s+chanted)?\s*(?:is|was|:)?\s*([a-z0-9\s-]+?)(?:\s+(?:times?|rounds?|for)\b|[.,;]|$)/i,
    /\bchanted\s+([a-z0-9\s-]+?)(?:\s+(?:times?|rounds?|for)\b|[.,;]|$)/i,
    /\b([a-z0-9\s-]+?)\s+(?:times?|rounds?)\s+(?:of\s+)?(?:nama|chanting)\b/i,
    /\b([a-z0-9\s-]+?)\s+namas?\b/i,
    /,\s*([a-z0-9\s-]{1,30})\s*$/i
  ];

  for (const pattern of patterns) {
    const match = transcript.match(pattern);
    if (!match?.[1]) continue;
    const candidate = cleanText(match[1]);
    const count = firstPositiveIntegerFromText(candidate);
    if (count) {
      return {
        value: String(count),
        confidence: 0.88,
        reason: `Matched Nama count with "${pattern.source}" pattern.`
      };
    }
  }

  return { value: '', confidence: 0, reason: 'No reliable Nama count match found.' };
};

export const deriveNamaCountDelta = (fields: NamaLogFields): number => {
  if (fields.namaCountDelta && fields.namaCountDelta > 0) return Math.floor(fields.namaCountDelta);

  const fromNama = firstPositiveIntegerFromText(fields.namaChanted);
  if (fromNama) return fromNama;
  return 0;
};

export const parseTranscriptToNamaFields = (rawTranscript: string): ParsedNamaResult => {
  const normalizedTranscript = cleanText(rawTranscript);

  const detected = {
    name: detectName(normalizedTranscript),
    state: detectState(normalizedTranscript),
    timeChanted: detectTime(normalizedTranscript),
    namaChanted: detectNama(normalizedTranscript)
  };

  const missingFields = FIELD_KEYS.filter((key) => !detected[key].value.trim());
  const weakFields = FIELD_KEYS.filter((key) => detected[key].confidence > 0 && detected[key].confidence < 0.7);

  const totalConfidence = FIELD_KEYS.reduce((sum, key) => sum + detected[key].confidence, 0);
  const overallConfidence = Number((totalConfidence / FIELD_KEYS.length).toFixed(2));

  return {
    fields: detected,
    normalizedTranscript,
    missingFields,
    weakFields,
    overallConfidence
  };
};
