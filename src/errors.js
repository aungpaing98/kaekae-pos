export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function requireInt(value, field, { min = 0 } = {}) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (!Number.isInteger(n) || n < min) {
    const bound = Number.isFinite(min) ? ` of at least ${min}` : '';
    throw new HttpError(400, `${field} must be a whole number${bound}`);
  }
  return n;
}

export function requireText(value, field) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw new HttpError(400, `${field} is required`);
  return text;
}
