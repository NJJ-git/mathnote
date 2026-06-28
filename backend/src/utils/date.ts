import { AppError } from './errors';

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const parseDateOnly = (value: string, fieldName: string): Date => {
  if (!DATE_ONLY_PATTERN.test(value)) {
    throw new AppError(400, 'INVALID_DATE', `${fieldName} must be in YYYY-MM-DD format`);
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);

  if (Number.isNaN(parsed.getTime())) {
    throw new AppError(400, 'INVALID_DATE', `${fieldName} is invalid`);
  }

  return parsed;
};

export const toDateString = (value: Date | string | null | undefined): string | null => {
  if (!value) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString().slice(0, 10);
};
