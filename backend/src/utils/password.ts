import bcrypt from 'bcryptjs';

const COST_FACTOR = 12;

export const hashPassword = async (plainPassword: string): Promise<string> =>
  bcrypt.hash(plainPassword, COST_FACTOR);

export const verifyPassword = async (
  plainPassword: string,
  passwordHash: string
): Promise<boolean> => bcrypt.compare(plainPassword, passwordHash);
