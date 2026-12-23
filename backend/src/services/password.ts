import { Algorithm, hash, verify } from '@node-rs/argon2';

/**
 * Parámetros OWASP para Argon2id. Se mantienen fijos para que todos los
 * hashes del sistema sean verificables con la misma configuración.
 */
const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  algorithm: Algorithm.Argon2id
} as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(
  passwordHash: string,
  password: string
): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}
