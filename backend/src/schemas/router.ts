import { z } from 'zod';
import { categorySchema } from './product.js';

/**
 * Esquema interno del router F2.
 *
 * No se expone al frontend ni se persiste: es la evaluación efímera del
 * turno. F2 no crea `ConversationContext` ni acumula slots entre mensajes.
 *
 * Los parámetros fueron aplicados por la orden NATURAL-14, que autorizó
 * implementar F2. Su ratificación formal como decisiones (N11-02…N11-05) y los
 * textos de DA-01 quedan registrados en NATURAL-16 y pendientes de aprobación
 * del Director. Las propuestas documentales DA-01 siguen siendo sustituibles.
 */

export const useCaseSchema = z.enum([
  'programming',
  'design',
  'office',
  'study',
  'gaming',
  'general'
]);

export type UseCase = z.infer<typeof useCaseSchema>;

export const routerIntentSchema = z.enum([
  'greeting',
  'thanks',
  'farewell',
  'capabilities',
  'general_question',
  'product_search',
  'product_recommendation',
  'product_details',
  'stock_check',
  'price_check',
  'product_comparison',
  'refinement',
  'clarification',
  'unknown'
]);

export type RouterIntent = z.infer<typeof routerIntentSchema>;

const budgetSchema = z
  .object({
    min: z.number().min(0).max(100000).nullable(),
    max: z.number().min(0).max(100000).nullable(),
    currency: z.literal('USD')
  })
  .strict()
  .refine(
    (value) =>
      value.min === null || value.max === null || value.min <= value.max,
    { message: 'El presupuesto mínimo no puede superar al máximo' }
  );

export const routerSlotsSchema = z
  .object({
    category: categorySchema.nullable(),
    useCases: z
      .array(useCaseSchema)
      .max(3)
      .refine((values) => new Set(values).size === values.length, {
        message: 'useCases no puede contener duplicados'
      }),
    budget: budgetSchema.nullable(),
    preferences: z.array(z.string().min(1).max(40)).max(5),
    productRefs: z.array(z.string().min(1).max(80)).max(4),
    requestedAttribute: z.string().min(1).max(60).nullable()
  })
  .strict();

export type RouterSlots = z.infer<typeof routerSlotsSchema>;

export const routerOutputSchema = z
  .object({
    primaryIntent: routerIntentSchema,
    intents: z
      .array(routerIntentSchema)
      .min(1)
      .max(2)
      .refine((values) => new Set(values).size === values.length, {
        message: 'intents no puede contener duplicados'
      }),
    confidence: z.number().min(0).max(1),
    needsClarification: z.boolean(),
    clarificationQuestion: z.string().min(1).max(200).nullable(),
    slots: routerSlotsSchema
  })
  .strict()
  .refine(
    (value) =>
      value.primaryIntent === value.intents[0] ||
      value.intents.includes(value.primaryIntent),
    {
      message: 'primaryIntent debe figurar en intents',
      path: ['primaryIntent']
    }
  )
  .refine(
    (value) =>
      !value.needsClarification || value.clarificationQuestion !== null,
    {
      message: 'clarificationQuestion es obligatoria si needsClarification',
      path: ['clarificationQuestion']
    }
  );

export type RouterOutput = z.infer<typeof routerOutputSchema>;

/**
 * Clases deterministas de reconducción aprobadas en NATURAL-17 §6 y
 * implementadas en NATURAL-20 (DA-04 / N11-09 / H-02). No son aclaraciones de
 * datos del producto: describen un tema que el asistente no puede confirmar y
 * reconducen al catálogo.
 */
export type StoreQueryClass =
  | 'store_service'
  | 'technical_service'
  | 'software_license'
  | 'out_of_scope';

/**
 * Campos que F2 puede pedir aclarar. `budget` se conserva para completitud,
 * pero F2 no lo pregunta por defecto: el presupuesto no es obligatorio para
 * buscar.
 */
export type ClarificationField =
  | 'category'
  | 'equipmentType'
  | 'useCases'
  | 'productRef'
  | 'comparison'
  | 'refinement'
  | 'safety'
  | StoreQueryClass;

export interface ClarificationRequest {
  field: ClarificationField;
  text: string;
}

export type RouterRoute = 'commercial' | 'general' | 'clarification';

/**
 * Resultado interno del enrutamiento. Nunca se publica tal cual.
 */
export interface RouterDecision {
  route: RouterRoute;
  intent: RouterIntent;
  intents: RouterIntent[];
  confidence: number;
  slots: RouterSlots;
  source: 'router' | 'signal' | 'fallback';
  clarification: ClarificationRequest | null;
  reason?: string;
}
