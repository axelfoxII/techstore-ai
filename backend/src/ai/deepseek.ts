import { z } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../errors.js';

export interface LlmToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: LlmToolCall[];
  tool_call_id?: string;
}

export interface LlmToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface LlmCompletion {
  content: string | null;
  toolCalls: LlmToolCall[];
}

/**
 * Opciones por llamada. F2 las usa para el router (temperature 0,
 * max_tokens 300 y JSON mode opcional). Sin opciones, el cliente conserva
 * exactamente el comportamiento de la ruta comercial: 0.2 / 800.
 */
export interface LlmCallOptions {
  temperature?: number;
  maxTokens?: number;
  responseFormat?: 'json_object';
}

export interface LlmClient {
  complete(
    messages: LlmMessage[],
    tools: LlmToolDefinition[],
    options?: LlmCallOptions
  ): Promise<LlmCompletion>;
}

const toolCallSchema = z.object({
  id: z.string().min(1),
  type: z.literal('function'),
  function: z.object({
    name: z.string().min(1),
    arguments: z.string()
  })
});

const completionSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullable().optional(),
          tool_calls: z.array(toolCallSchema).optional()
        })
      })
    )
    .min(1)
});

export class DeepSeekClient implements LlmClient {
  async complete(
    messages: LlmMessage[],
    tools: LlmToolDefinition[],
    options: LlmCallOptions = {}
  ): Promise<LlmCompletion> {
    if (!env.DEEPSEEK_API_KEY) {
      throw new AppError(
        503,
        'AI_NOT_CONFIGURED',
        'La integración con DeepSeek no está configurada.'
      );
    }

    const url = `${env.DEEPSEEK_BASE_URL.replace(/\/+$/, '')}/chat/completions`;

    const body: Record<string, unknown> = {
      model: env.DEEPSEEK_MODEL,
      messages,
      temperature: options.temperature ?? 0.2,
      max_tokens: options.maxTokens ?? 800
    };

    // La ruta comercial siempre envía herramientas. El router F2 y la ruta
    // general llaman con `tools: []`: en ese caso no se envían `tools` ni
    // `tool_choice` para no pedir al proveedor que invente una llamada.
    if (tools.length > 0) {
      body.tools = tools;
      body.tool_choice = 'auto';
    }

    if (options.responseFormat !== undefined) {
      body.response_format = { type: options.responseFormat };
    }

    let response: Response;

    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.DEEPSEEK_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(env.DEEPSEEK_TIMEOUT_MS)
      });
    } catch (error) {
      const name = error instanceof Error ? error.name : '';

      if (name === 'TimeoutError' || name === 'AbortError') {
        throw new AppError(
          504,
          'UPSTREAM_TIMEOUT',
          'La IA tardó demasiado en responder.'
        );
      }

      throw new AppError(
        502,
        'UPSTREAM_ERROR',
        'No se pudo contactar con el servicio de IA.'
      );
    }

    if (!response.ok) {
      throw new AppError(
        502,
        'UPSTREAM_ERROR',
        'El servicio de IA devolvió una respuesta no válida.'
      );
    }

    const json: unknown = await response.json();
    const parsed = completionSchema.safeParse(json);

    if (!parsed.success) {
      throw new AppError(
        502,
        'UPSTREAM_ERROR',
        'La respuesta del servicio de IA no cumple el contrato esperado.'
      );
    }

    const message = parsed.data.choices[0]?.message;

    return {
      content: message?.content ?? null,
      toolCalls: message?.tool_calls ?? []
    };
  }
}
