import type { LlmMessage } from '../ai/deepseek.js';
import type { CustomerConstraints } from './commercial-constraints.js';

/**
 * TTL compartido por el historial textual y la memoria comercial. Ambos
 * expiran juntos: una conversación inactiva no conserva contexto comercial.
 */
export const CONVERSATION_TTL_MS = 30 * 60 * 1000;
const MAX_MESSAGES = 12;

interface StoredConversation {
  messages: LlmMessage[];
  updatedAt: number;
}

export class ConversationStore {
  private readonly conversations = new Map<string, StoredConversation>();

  get(conversationId: string): LlmMessage[] {
    const entry = this.conversations.get(conversationId);

    if (!entry) {
      return [];
    }

    if (Date.now() - entry.updatedAt > CONVERSATION_TTL_MS) {
      this.conversations.delete(conversationId);
      return [];
    }

    return entry.messages;
  }

  append(conversationId: string, messages: LlmMessage[]): void {
    const previous = this.get(conversationId);
    const next = [...previous, ...messages].slice(-MAX_MESSAGES);

    this.conversations.set(conversationId, {
      messages: next,
      updatedAt: Date.now()
    });
  }
}

/** Estado de disponibilidad que pidió el cliente. `undefined` = todos. */
export type AvailabilityMode = 'inStock' | 'outOfStock';

/** Instantánea mínima de un producto para reconocer rechazos posteriores. */
export interface PresentedProduct {
  id: string;
  name: string;
  brand: string;
  category: string;
}

/**
 * Memoria comercial estructurada e independiente del historial textual.
 *
 * No se apoya en `RouterSlots`: esos slots son una interpretación efímera del
 * router F2 y no sobreviven entre turnos. Aquí solo se guardan condiciones
 * comerciales confirmadas, disponibilidad, preferencias y productos que ya se
 * mostraron o rechazaron.
 */
export interface CommercialContext {
  constraints: CustomerConstraints;
  availability?: AvailabilityMode;
  preferences: string[];
  presentedProducts: PresentedProduct[];
  rejectedProductIds: string[];
  excludedBrands: string[];
  pendingRejectionClarification?: boolean;
  updatedAt: number;
}

export function createCommercialContext(
  now: number = Date.now()
): CommercialContext {
  return {
    constraints: {},
    preferences: [],
    presentedProducts: [],
    rejectedProductIds: [],
    excludedBrands: [],
    updatedAt: now
  };
}

/**
 * Copia profunda explícita. Evita que ChatService o los tests compartan
 * referencias mutables con el estado almacenado.
 */
function cloneContext(context: CommercialContext): CommercialContext {
  return {
    constraints: { ...context.constraints },
    ...(context.availability !== undefined
      ? { availability: context.availability }
      : {}),
    preferences: [...context.preferences],
    presentedProducts: context.presentedProducts.map((product) => ({
      ...product
    })),
    rejectedProductIds: [...context.rejectedProductIds],
    excludedBrands: [...context.excludedBrands],
    ...(context.pendingRejectionClarification !== undefined
      ? {
          pendingRejectionClarification:
            context.pendingRejectionClarification
        }
      : {}),
    updatedAt: context.updatedAt
  };
}

export class CommercialContextStore {
  private readonly contexts = new Map<string, CommercialContext>();

  get(conversationId: string): CommercialContext | undefined {
    const entry = this.contexts.get(conversationId);

    if (!entry) {
      return undefined;
    }

    if (Date.now() - entry.updatedAt > CONVERSATION_TTL_MS) {
      this.contexts.delete(conversationId);
      return undefined;
    }

    return cloneContext(entry);
  }

  save(conversationId: string, context: CommercialContext): void {
    this.contexts.set(
      conversationId,
      cloneContext({ ...context, updatedAt: Date.now() })
    );
  }

  delete(conversationId: string): void {
    this.contexts.delete(conversationId);
  }
}
