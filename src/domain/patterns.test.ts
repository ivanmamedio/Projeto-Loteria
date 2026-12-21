import { describe, expect, it } from 'vitest';
import { patternWeights } from './patterns';

describe('patternWeights', () => {
  const createContext = (historico: number[][] = []) => ({
    historico,
    universo: 25,
    dezenasValidas: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    k: 15,
  });

  it('retorna array do mesmo tamanho que dezenasValidas', () => {
    const historico = [
      [1, 2, 3, 5, 8, 13, 21, 4, 6, 7, 9, 10, 11, 12, 14],
      [1, 2, 3, 5, 8, 13, 21, 15, 16, 17, 18, 19, 20, 22, 23],
      [1, 2, 3, 5, 8, 13, 21, 24, 25, 4, 6, 7, 9, 10, 11],
    ];

    const ctx = createContext(historico);
    const pesos = patternWeights(ctx);

    expect(pesos.length).toBe(ctx.dezenasValidas.length);
  });

  it('todos os pesos devem ser positivos', () => {
    const historico = [
      [1, 2, 3, 5, 8, 13, 21, 4, 6, 7, 9, 10, 11, 12, 14],
      [1, 2, 3, 5, 8, 13, 21, 15, 16, 17, 18, 19, 20, 22, 23],
      [1, 2, 3, 5, 8, 13, 21, 24, 25, 4, 6, 7, 9, 10, 11],
    ];

    const ctx = createContext(historico);
    const pesos = patternWeights(ctx);

    expect(pesos.every((p) => p > 0)).toBe(true);
  });

  it('media deve ser ~1 (normalizado)', () => {
    const historico = [
      [1, 2, 3, 5, 8, 13, 21, 4, 6, 7, 9, 10, 11, 12, 14],
      [1, 2, 3, 5, 8, 13, 21, 15, 16, 17, 18, 19, 20, 22, 23],
      [1, 2, 3, 5, 8, 13, 21, 24, 25, 4, 6, 7, 9, 10, 11],
    ];

    const ctx = createContext(historico);
    const pesos = patternWeights(ctx);

    const media = pesos.reduce((a, b) => a + b, 0) / pesos.length;
    expect(media).toBeCloseTo(1, 1);
  });

  it('funciona sem historico (todos os fatores neutros)', () => {
    const ctx = createContext([]);
    const pesos = patternWeights(ctx);

    expect(pesos.length).toBe(ctx.dezenasValidas.length);
    expect(pesos.every((p) => p > 0)).toBe(true);
  });
});
