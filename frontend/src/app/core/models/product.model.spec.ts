import type { ChatResultType } from './product.model';

describe('ChatResultType', () => {
  it('incluye conversational y clarification junto a los valores comerciales', () => {
    const values: ChatResultType[] = [
      'match',
      'detail',
      'stock',
      'comparison',
      'conversational',
      'clarification',
      'alternative',
      'no_results'
    ];

    expect(values).toContain('conversational');
    expect(values).toContain('clarification');
  });
});
