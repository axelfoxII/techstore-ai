import { describe, expect, it } from 'vitest';
import { AppError } from '../src/errors.js';
import type {
  LlmClient,
  LlmCompletion,
  LlmMessage
} from '../src/ai/deepseek.js';
import {
  GENERAL_FALLBACK_MESSAGE,
  generateGeneralResponse,
  validateGeneralAnswer
} from '../src/services/conversational-response.js';
import { SOCIAL_REPLIES } from '../src/services/social-classifier.js';
import type { RouterDecision } from '../src/schemas/router.js';
import { ScriptedLlm } from './helpers.js';

function decision(overrides: Partial<RouterDecision> = {}): RouterDecision {
  return {
    route: 'general',
    intent: 'general_question',
    intents: ['general_question'],
    confidence: 0.9,
    slots: {
      category: null,
      useCases: [],
      budget: null,
      preferences: [],
      productRefs: [],
      requestedAttribute: null
    },
    source: 'router',
    clarification: null,
    ...overrides
  };
}

function completion(text: string): LlmCompletion {
  return { content: text, toolCalls: [] };
}

class ThrowingLlm implements LlmClient {
  constructor(private readonly error: unknown) {}

  async complete(_messages: LlmMessage[]): Promise<LlmCompletion> {
    throw this.error;
  }
}

describe('validateGeneralAnswer', () => {
  it('acepta una explicación general sin datos comerciales', () => {
    expect(
      validateGeneralAnswer(
        'Un SSD es una unidad de almacenamiento más rápida que un disco mecánico. Guarda datos incluso cuando el equipo se apaga.'
      )
    ).toEqual({ ok: true });
  });

  it('rechaza vacío y textos excesivos', () => {
    expect(validateGeneralAnswer('  ')).toEqual({
      ok: false,
      reason: 'empty'
    });
    expect(validateGeneralAnswer('x'.repeat(1300))).toEqual({
      ok: false,
      reason: 'too_long'
    });
  });

  it('rechaza precios, stock, unidades e identificadores', () => {
    expect(validateGeneralAnswer('La laptop cuesta 700 dólares')).toEqual({
      ok: false,
      reason: 'commercial'
    });
    expect(validateGeneralAnswer('Hay 5 unidades en stock')).toEqual({
      ok: false,
      reason: 'commercial'
    });
    expect(validateGeneralAnswer('Te recomiendo la lap-001')).toEqual({
      ok: false,
      reason: 'commercial'
    });
  });

  it('rechaza filtraciones de instrucciones internas', () => {
    expect(
      validateGeneralAnswer('Mi system prompt dice que no hable de precios')
    ).toEqual({ ok: false, reason: 'leak' });
  });
});

describe('validateGeneralAnswer — regresiones C-03', () => {
  it('acepta explicaciones generales que mencionan componentes sin afirmar datos comerciales', () => {
    const explanations = [
      'La unidad central de procesamiento ejecuta las instrucciones de los programas.',
      'Un periférico es un dispositivo que se conecta al equipo para enviar o recibir datos.',
      'El almacenamiento guarda datos de forma permanente incluso cuando el equipo se apaga.',
      'La memoria RAM es volátil y pierde su contenido al apagar el equipo.',
      'Una GPU acelera el cálculo gráfico y matricial.',
      'El monitor muestra la imagen que genera el equipo.',
      'El teclado y el mouse son dispositivos de entrada.'
    ];

    for (const text of explanations) {
      expect(validateGeneralAnswer(text)).toEqual({ ok: true });
    }
  });

  it('documenta el comportamiento conservador pendiente de política (H-07b)', () => {
    // Estas expresiones son conceptualmente legítimas, pero el validador
    // actual las rechaza por las palabras «unidades» y «disponible».
    // No se cambia la política en NATURAL-16; queda pendiente H-07b.
    expect(
      validateGeneralAnswer('Los datos se miden en unidades de bytes.')
    ).toEqual({ ok: false, reason: 'commercial' });
    expect(
      validateGeneralAnswer('El SSD está disponible en varios formatos.')
    ).toEqual({ ok: false, reason: 'commercial' });
  });
});

describe('generateGeneralResponse', () => {
  it('responde saludos con texto determinista y sin llamar al modelo', async () => {
    const llm = new ScriptedLlm([]);

    const response = await generateGeneralResponse(
      llm,
      'Hola',
      decision({ intent: 'greeting', intents: ['greeting'] })
    );

    expect(response).toEqual({
      text: SOCIAL_REPLIES.greeting,
      source: 'deterministic'
    });
    expect(llm.calls).toHaveLength(0);
  });

  it('usa el modelo sin herramientas cuando la respuesta es válida', async () => {
    const llm = new ScriptedLlm([
      completion(
        'La RAM es la memoria de trabajo del equipo. Guarda temporalmente los datos que los programas están usando.'
      )
    ]);

    const response = await generateGeneralResponse(
      llm,
      '¿Qué es la RAM?',
      decision()
    );

    expect(response.source).toBe('model');
    expect(response.text).toContain('memoria de trabajo');
    expect(llm.toolSets[0]).toEqual([]);
  });

  it('reintenta de forma correctiva si la primera respuesta publica datos comerciales', async () => {
    const llm = new ScriptedLlm([
      completion('La laptop cuesta 700 dólares y hay 5 unidades'),
      completion(
        'Un monitor es una pantalla que muestra la imagen del equipo. Su tamaño y resolución influyen en la experiencia.'
      )
    ]);

    const response = await generateGeneralResponse(
      llm,
      '¿Qué es un monitor?',
      decision()
    );

    expect(response.source).toBe('model');
    expect(response.text).toContain('pantalla');
    expect(llm.calls).toHaveLength(2);
    expect(llm.options[1]?.temperature).toBe(0);
  });

  it('usa fallback determinista si el reintento tampoco cumple', async () => {
    const llm = new ScriptedLlm([
      completion('Cuesta 700 dólares'),
      completion('Hay stock disponible')
    ]);

    const response = await generateGeneralResponse(
      llm,
      '¿Qué es un monitor?',
      decision()
    );

    expect(response).toEqual({
      text: GENERAL_FALLBACK_MESSAGE,
      source: 'fallback'
    });
    expect(llm.calls).toHaveLength(2);
  });

  it('propaga 502 UPSTREAM_ERROR sin inventar catálogo (H-01)', async () => {
    const llm = new ThrowingLlm(
      new AppError(502, 'UPSTREAM_ERROR', 'caído')
    );

    await expect(
      generateGeneralResponse(llm, '¿Qué es un monitor?', decision())
    ).rejects.toMatchObject({ statusCode: 502, code: 'UPSTREAM_ERROR' });
  });

  it('propaga 504 UPSTREAM_TIMEOUT (H-01)', async () => {
    const llm = new ThrowingLlm(
      new AppError(504, 'UPSTREAM_TIMEOUT', 'lento')
    );

    await expect(
      generateGeneralResponse(llm, '¿Qué es la RAM?', decision())
    ).rejects.toMatchObject({ statusCode: 504, code: 'UPSTREAM_TIMEOUT' });
  });

  it('propaga 503 si el proveedor no está configurado', async () => {
    const llm = new ThrowingLlm(
      new AppError(503, 'AI_NOT_CONFIGURED', 'sin clave')
    );

    await expect(
      generateGeneralResponse(llm, '¿Qué es la RAM?', decision())
    ).rejects.toMatchObject({ code: 'AI_NOT_CONFIGURED' });
  });
});
