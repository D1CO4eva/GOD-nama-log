export const createIdempotencyKey = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `nl-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};
