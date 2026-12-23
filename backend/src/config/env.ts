import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const emptyToUndefined = (value: unknown): unknown =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGIN: z.string().default('http://localhost:4200'),

  AWS_REGION: z.string().default('us-east-1'),
  AWS_ENDPOINT_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  AWS_CA_PATH: z.preprocess(emptyToUndefined, z.string().optional()),
  AWS_ACCESS_KEY_ID: z.preprocess(emptyToUndefined, z.string().optional()),
  AWS_SECRET_ACCESS_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  PRODUCTS_TABLE: z.string().default('TechStoreProducts'),
  CATALOG_CATEGORIES_TABLE: z.string().default('TechStoreCatalogCategories'),

  // F2.2 — identidad y autorización.
  USERS_TABLE: z.string().default('TechStoreUsers'),
  SESSIONS_TABLE: z.string().default('TechStoreSessions'),
  SESSION_TTL_MINUTES: z.coerce.number().int().min(1).max(1440).default(480),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  TRUST_PROXY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  AUTH_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(100).default(5),
  AUTH_WINDOW_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),

  // F1 - respuestas sociales deterministas (desactivadas por defecto).
  CHAT_SOCIAL_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),

  // F2 - preguntas generales, aclaraciones y enrutamiento de intenciones.
  // Desactivada por defecto: al apagarla se conserva F1 + ruta comercial T24.
  CHAT_GENERAL_QUESTIONS_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),

  // F2.3 — almacenamiento local de imágenes (relativo al directorio del backend).
  MEDIA_DIR: z.string().min(1).default('var/media'),
  ADMIN_BOOTSTRAP_EMAIL: z.preprocess(
    emptyToUndefined,
    z.string().email().optional()
  ),
  ADMIN_BOOTSTRAP_PASSWORD: z.preprocess(
    emptyToUndefined,
    z.string().min(12).max(128).optional()
  ),
  ADMIN_BOOTSTRAP_NAME: z.preprocess(
    emptyToUndefined,
    z.string().min(2).max(80).optional()
  ),

  // TECHSTORE-CLOUDINARY-01 — almacenamiento remoto de imágenes.
  // Solo backend: el API Secret nunca debe llegar al frontend.
  CLOUDINARY_CLOUD_NAME: z.preprocess(
    emptyToUndefined,
    z.string().min(1).optional()
  ),
  CLOUDINARY_API_KEY: z.preprocess(
    emptyToUndefined,
    z.string().min(1).optional()
  ),
  CLOUDINARY_API_SECRET: z.preprocess(
    emptyToUndefined,
    z.string().min(1).optional()
  ),

  DEEPSEEK_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  DEEPSEEK_BASE_URL: z.string().url().default('https://api.deepseek.com'),
  DEEPSEEK_MODEL: z.string().default('deepseek-chat'),
  DEEPSEEK_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(20000)
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Configuración de entorno inválida: ${details}`);
}

export const env = parsed.data;

/**
 * Raíz del backend, independiente del directorio desde el que se arranque el
 * proceso. `src/config/env.ts` y `dist/config/env.js` quedan ambos a dos
 * niveles de la raíz.
 */
export const BACKEND_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..'
);

/**
 * Ruta física resuelta de `MEDIA_DIR`. Se mantiene fuera de `env` para no
 * alterar el contrato de variables de entorno ni registrar rutas absolutas.
 */
export const MEDIA_ROOT = path.resolve(BACKEND_ROOT, env.MEDIA_DIR);

if (env.NODE_ENV === 'production' && !env.COOKIE_SECURE) {
  throw new Error(
    'Configuración insegura: COOKIE_SECURE debe ser true en producción.'
  );
}

export type Env = typeof env;
