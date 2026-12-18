import { describe, expect, it, vi } from 'vitest';

import { loadData } from './load-data';

describe('load-data', () => {
  it('returns error on network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('boom')));
    const result = await loadData('http://example.com/x.json');
    expect(result.ok).toBe(false);
    expect(result.error).toContain('boom');
    vi.unstubAllGlobals();
  });

  it('returns data on success (lottery data)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          schemaVersion: 1,
          concursos: [{ concurso: 1, data: '2026-01-01', dezenas: [1, 2, 3, 4, 5, 6] }],
        }),
      }),
    );
    const result = await loadData('http://example.com/x.json', 'mega-sena');
    expect(result.ok).toBe(true);
    expect(result.data?.concursos).toHaveLength(1);
    vi.unstubAllGlobals();
  });

  it('returns data on success (generic JSON without concursos)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ schemaVersion: 1, value: 42 }),
      }),
    );
    // @ts-expect-error - testing generic JSON without LoteriaData structure
    const result = await loadData<{ value: number }>('http://example.com/x.json');
    expect(result.ok).toBe(true);
    expect(result.data?.value).toBe(42);
    vi.unstubAllGlobals();
  });
});
