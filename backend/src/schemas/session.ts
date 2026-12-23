import { z } from 'zod';

export const sessionIdSchema = z
  .string()
  .min(20)
  .max(200)
  .regex(/^[A-Za-z0-9_-]+$/, 'ID de sesión inválido');

export const sessionSchema = z
  .object({
    sessionId: sessionIdSchema,
    userId: z.string().min(1).max(80),
    email: z.string().min(1).max(254),
    createdAt: z.string().datetime(),
    /** Epoch en segundos. Se valida en código; TTL es solo limpieza. */
    expiresAt: z.number().int().positive(),
    lastSeenAt: z.string().datetime().optional(),
    revokedAt: z.string().datetime().optional(),
    userAgentHash: z.string().length(64).optional(),
    ipHash: z.string().length(64).optional(),
    entity: z.literal('session').optional()
  })
  .strict();

export type Session = z.infer<typeof sessionSchema>;

export function isSessionExpired(
  session: Pick<Session, 'expiresAt'>,
  nowEpochSeconds: number
): boolean {
  return session.expiresAt <= nowEpochSeconds;
}

export function isSessionUsable(
  session: Pick<Session, 'expiresAt' | 'revokedAt'>,
  nowEpochSeconds: number
): boolean {
  return (
    session.revokedAt === undefined &&
    !isSessionExpired(session, nowEpochSeconds)
  );
}
