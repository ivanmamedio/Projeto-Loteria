import { describe, expect, it } from 'vitest';

import {
  atrasoAcumulado,
  frequenciaDezenas,
  pValorChiQuadradoExato,
  quiQuadrado,
  valorZ,
  varianciaSomaDezenas,
} from './stats';

describe('stats', () => {
  it('frequenciaDezenas counts occurrences', () => {
    const freq = frequenciaDezenas([[1, 2], [2, 3], [1]]);
    expect(freq).toEqual({ 1: 2, 2: 2, 3: 1 });
  });

  it('atrasoAcumulado returns 0 for empty-ish input', () => {
    expect(atrasoAcumulado([], 1)).toBe(0);
  });

  it('valorZ returns 0 when std is 0', () => {
    expect(valorZ(5, 3, 0)).toBe(0);
    expect(valorZ(5, 3, 2)).toBe(1);
  });

  it('quiQuadrado returns finite non-negative chi2', () => {
    const result = quiQuadrado(
      [
        [1, 2],
        [2, 3],
      ],
      4,
    );
    expect(result.chi2).toBeGreaterThanOrEqual(0);
    expect(result.graus).toBe(3);
    expect(result.pValor).toBeGreaterThanOrEqual(0);
    expect(result.pValor).toBeLessThanOrEqual(1);
  });

  it('varianciaSomaDezenas handles single record', () => {
    expect(varianciaSomaDezenas([[1, 2, 3]], 10)).toBe(0);
  });

  // J1: p-valor do qui-quadrado - validar contra valores de referência do scipy
  describe('pValorChiQuadradoExato - validação contra scipy', () => {
    const testCases = [
      { chi2: 3.84, gl: 1, expected: 0.05004 },
      { chi2: 24, gl: 24, expected: 0.4616 },
      { chi2: 59, gl: 59, expected: 0.47551 },
      { chi2: 80, gl: 59, expected: 0.03578 },
      { chi2: 120, gl: 99, expected: 0.07424 },
      { chi2: 10, gl: 5, expected: 0.07524 },
      { chi2: 35, gl: 24, expected: 0.0684 },
      { chi2: 99, gl: 99, expected: 0.4811 },
      { chi2: 300, gl: 99, expected: 0.0 }, // approx 0
    ];

    for (const { chi2, gl, expected } of testCases) {
      it(`pValorChiQuadradoExato(${chi2}, ${gl}) ≈ ${expected}`, () => {
        const result = pValorChiQuadradoExato(chi2, gl);
        expect(Math.abs(result - expected)).toBeLessThan(1e-4);
      });
    }

    it('edge cases', () => {
      expect(pValorChiQuadradoExato(0, 1)).toBe(1);
      expect(pValorChiQuadradoExato(-1, 1)).toBe(1);
      expect(pValorChiQuadradoExato(10, 0)).toBe(0);
      expect(pValorChiQuadradoExato(10, -1)).toBe(0);
    });
  });
});
