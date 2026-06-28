export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const isAppError = (error: unknown): error is AppError => error instanceof AppError;

const maskString = (value: string): string =>
  value
    .replace(/Bearer\s+[A-Za-z0-9\-_.=]+/gi, 'Bearer [REDACTED]')
    .replace(/eyJ[A-Za-z0-9\-_.=]+/g, '[REDACTED_JWT]')
    .replace(/postgres(?:ql)?:\/\/[^@\s]+@/gi, 'postgresql://[REDACTED]@')
    .replace(/token["']?\s*[:=]\s*["'][^"']+["']/gi, 'token:"[REDACTED]"')
    .replace(/cookie["']?\s*[:=]\s*["'][^"']+["']/gi, 'cookie:"[REDACTED]"');

export const maskSensitive = (value: unknown): unknown => {
  if (typeof value === 'string') {
    return maskString(value);
  }

  if (Array.isArray(value)) {
    return value.map((item) => maskSensitive(item));
  }

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, nestedValue]) => [key, maskSensitive(nestedValue)])
    );
  }

  return value;
};
