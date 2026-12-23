import { z } from 'zod';

export const userRoleSchema = z.enum(['ADMIN', 'USER']);
export const userStatusSchema = z.enum(['ACTIVE', 'DISABLED']);

/** Identificador interno del actor sistema (bootstrap). */
export const SYSTEM_USER_ID =
  'usr-00000000-0000-0000-0000-000000000000';

/**
 * El email es la clave primaria de `TechStoreUsers` y es inmutable.
 * Se normaliza a minúsculas para que la unicidad sea efectiva.
 */
export const emailSchema = z
  .string()
  .trim()
  .max(254, 'El email no puede superar 254 caracteres')
  .email('Email inválido')
  .transform((value) => value.toLowerCase());

export const passwordSchema = z
  .string()
  .min(12, 'La contraseña debe tener al menos 12 caracteres')
  .max(128, 'La contraseña no puede superar 128 caracteres');

export const userIdSchema = z
  .string()
  .regex(
    /^usr-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    'ID de usuario inválido'
  );

export const displayNameSchema = z.string().trim().min(2).max(80);
export const isoDateSchema = z.string().datetime();

export const userSchema = z
  .object({
    email: emailSchema,
    userId: userIdSchema,
    displayName: displayNameSchema,
    passwordHash: z.string().min(1).max(500),
    role: userRoleSchema,
    status: userStatusSchema,
    createdAt: isoDateSchema,
    updatedAt: isoDateSchema,
    createdBy: userIdSchema,
    updatedBy: userIdSchema,
    version: z.number().int().nonnegative(),
    lastLoginAt: isoDateSchema.optional(),
    entity: z.literal('user').optional()
  })
  .strict();

export type User = z.infer<typeof userSchema>;
export type UserRole = z.infer<typeof userRoleSchema>;
export type UserStatus = z.infer<typeof userStatusSchema>;

export const userViewSchema = z
  .object({
    userId: userIdSchema,
    email: emailSchema,
    displayName: displayNameSchema,
    role: userRoleSchema,
    status: userStatusSchema,
    createdAt: isoDateSchema,
    updatedAt: isoDateSchema,
    lastLoginAt: isoDateSchema.optional()
  })
  .strict();

export type UserView = z.infer<typeof userViewSchema>;

/** Proyección pública: nunca incluye passwordHash ni metadatos internos. */
export function toUserView(user: User): UserView {
  const {
    userId,
    email,
    displayName,
    role,
    status,
    createdAt,
    updatedAt,
    lastLoginAt
  } = user;

  return userViewSchema.parse({
    userId,
    email,
    displayName,
    role,
    status,
    createdAt,
    updatedAt,
    ...(lastLoginAt !== undefined ? { lastLoginAt } : {})
  });
}

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1).max(128)
  })
  .strict();

export type LoginInput = z.infer<typeof loginSchema>;

export const userCreateSchema = z
  .object({
    email: emailSchema,
    displayName: displayNameSchema,
    password: passwordSchema,
    role: userRoleSchema.default('USER')
  })
  .strict();

export type UserCreateInput = z.infer<typeof userCreateSchema>;

export const userUpdateSchema = z
  .object({
    displayName: displayNameSchema.optional(),
    role: userRoleSchema.optional(),
    status: userStatusSchema.optional()
  })
  .strict()
  .refine(
    (value) =>
      value.displayName !== undefined ||
      value.role !== undefined ||
      value.status !== undefined,
    { message: 'Debe indicar al menos un campo para actualizar' }
  );

export type UserUpdateInput = z.infer<typeof userUpdateSchema>;

export const passwordResetSchema = z
  .object({ password: passwordSchema })
  .strict();

export type PasswordResetInput = z.infer<typeof passwordResetSchema>;

export const userListFiltersSchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(50),
    cursor: z.string().max(2000).optional()
  })
  .strict();

export type UserListFilters = z.infer<typeof userListFiltersSchema>;

export function isUserActive(user: Pick<User, 'status'>): boolean {
  return user.status === 'ACTIVE';
}

export function isActiveAdmin(
  user: Pick<User, 'role' | 'status'>
): boolean {
  return user.role === 'ADMIN' && user.status === 'ACTIVE';
}
