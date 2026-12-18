import { describe, expect, it } from 'vitest';

import { atrasoPonderado, frequenciaPonderada } from './weights';

describe('weights', () => {
  it('frequenciaPonderada empty returns empty', () => {
    expect(frequenciaPonderada([])).toEqual({});
  });

  it('frequenciaPonderada returns weight for each universe value', () => {
    // totalDezenas=5, universo 1..5
    const result = frequenciaPonderada([1, 1, 2], 5);
    expect(Object.keys(result)).toHaveLength(5); // todas as 5 dezenas têm peso
    expect(result[1]).toBeDefined();
    expect(result[3]).toBeDefined(); // nunca saiu, tem peso
    expect(result[5]).toBeDefined();
  });

  it('frequenciaPonderada: maior frequência → maior peso (F8)', () => {
    const result = frequenciaPonderada([1, 1, 1, 2, 3], 5, 1.0);
    // 1 apareceu 3x, 2 e 3 apareceram 1x, 4 e 5 nunca
    // média = 5/5 = 1
    // peso(1) = ((3+1)/(1+1))^1 = 2
    // peso(2) = ((1+1)/(1+1))^1 = 1
    // peso(4) = ((0+1)/(1+1))^1 = 0.5
    expect(result[1]).toBeGreaterThan(result[2] ?? 0);
    expect(result[2]).toBeGreaterThan(result[4] ?? 0);
  });

  it('atrasoPonderado: maior atraso → maior peso (F9)', () => {
    const result = atrasoPonderado({ 1: 0, 2: 30, 3: 10 }, 1.0);
    // atrasos: 0, 30, 10 → média = 40/3 ≈ 13.33
    // peso(1) = ((0+1)/(13.33+1))^1 ≈ 0.069
    // peso(2) = ((30+1)/(13.33+1))^1 ≈ 2.14
    // peso(3) = ((10+1)/(13.33+1))^1 ≈ 0.73
    expect(result[2]).toBeGreaterThan(result[3] ?? 0);
    expect(result[3]).toBeGreaterThan(result[1] ?? 0);
  });

  it('atrasoPonderado com beta > 1 amplifica viés', () => {
    const resultBeta1 = atrasoPonderado({ 1: 0, 2: 30 }, 1.0);
    const resultBeta2 = atrasoPonderado({ 1: 0, 2: 30 }, 2.0);
    // Com beta=2, a diferença entre pesos deve ser maior
    const w1_1 = resultBeta1[1] ?? 0;
    const w1_2 = resultBeta1[2] ?? 0;
    const w2_1 = resultBeta2[1] ?? 0;
    const w2_2 = resultBeta2[2] ?? 0;
    const ratio1 = w1_2 / w1_1;
    const ratio2 = w2_2 / w2_1;
    expect(ratio2).toBeGreaterThan(ratio1);
  });
});
