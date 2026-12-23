import { z } from 'zod';
import { productViewSchema } from './product.js';

export const chatRequestSchema = z
  .object({
    conversationId: z
      .string()
      .regex(/^conv_[A-Za-z0-9-]{6,64}$/, 'conversationId inválido')
      .optional(),
    message: z.string().trim().min(1).max(1000)
  })
  .strict();

export type ChatRequest = z.infer<typeof chatRequestSchema>;

export const chatStatusSchema = z.enum(['ok', 'no_results', 'error']);

/**
 * Distingue la intención comercial de la respuesta. Solo `match` puede
 * afirmar que los productos cumplen todos los criterios del cliente.
 */
export const chatResultTypeSchema = z.enum([
  'match',
  'detail',
  'stock',
  'comparison',
  'conversational',
  'clarification',
  'alternative',
  'no_results'
]);

export const chatResponseSchema = z
  .object({
    conversationId: z.string().regex(/^conv_[A-Za-z0-9-]{6,64}$/),
    message: z.string().min(1).max(4000),
    resultType: chatResultTypeSchema,
    products: z.array(productViewSchema).max(10),
    alternatives: z.array(productViewSchema).max(10).default([]),
    status: chatStatusSchema
  })
  .strict();

export type ChatResponse = z.infer<typeof chatResponseSchema>;
export type ChatStatus = z.infer<typeof chatStatusSchema>;
export type ChatResultType = z.infer<typeof chatResultTypeSchema>;
