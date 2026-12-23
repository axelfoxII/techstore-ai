import { afterEach, describe, expect, it } from 'vitest';
import { DeepSeekClient } from '../src/ai/deepseek.js';
import { env } from '../src/config/env.js';

describe('DeepSeekClient', () => {
  const originalKey = env.DEEPSEEK_API_KEY;

  afterEach(() => {
    env.DEEPSEEK_API_KEY = originalKey;
  });

  it('falla de forma controlada si no hay clave configurada', async () => {
    env.DEEPSEEK_API_KEY = undefined;

    const client = new DeepSeekClient();

    await expect(client.complete([], [])).rejects.toMatchObject({
      statusCode: 503,
      code: 'AI_NOT_CONFIGURED'
    });
  });
});
