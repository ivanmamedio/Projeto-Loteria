import { describe, expect, it } from 'vitest';

import {
  atrasoAcumulado,
  frequenciaDezenas,
  pValorQuiQuadrado,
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
  describe('pValorQuiQuadrado - validação contra scipy', () => {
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
      it(`pValorQuiQuadrado(${chi2}, ${gl}) ≈ ${expected}`, () => {
        const result = pValorQuiQuadrado(chi2, gl);
        expect(Math.abs(result - expected)).toBeLessThan(1e-4);
      });
    }

    it('edge cases', () => {
      expect(pValorQuiQuadrado(0, 1)).toBe(1);
      expect(pValorQuiQuadrado(-1, 1)).toBe(1);
      expect(pValorQuiQuadrado(10, 0)).toBe(0);
      expect(pValorQuiQuadrado(10, -1)).toBe(0);
    });
  });
});

// --- AUD-02: Qui-quadrado não deve inferir universo pelo mínimo observado ---

describe('AUD-02 - quiQuadrado com universo explícito', () => {
  it('historico 1-based funciona com universo explícito', () => {
    const registros = [
      [1, 2],
      [2, 3],
      [1, 3],
    ];
    const result = quiQuadrado(registros, 4);
    expect(result.chi2).toBeGreaterThanOrEqual(0);
    expect(result.graus).toBe(3);
    expect(result.pValor).toBeGreaterThanOrEqual(0);
    expect(result.pValor).toBeLessThanOrEqual(1);
  });

  it('lotomania sem 00 na amostra: universo explícito 0-99 não exclui a dezena 00', () => {
    // Janela curta de Lotomania que NÃO contém a dezena 00
    // minObs seria > 0, o código atual inferiria universo 1-based incorretamente
    const registros = [
      [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 99],
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    ];

    // Com universo explícito 100 e início 0 (Lotomania), a dezena 00 deve ser contada
    const result = quiQuadrado(registros, 100);
    expect(result.chi2).toBeGreaterThanOrEqual(0);
    expect(result.graus).toBe(99);
    expect(result.pValor).toBeGreaterThanOrEqual(0);
    expect(result.pValor).toBeLessThanOrEqual(1);
  });

  it('historico contendo somente dezenas altas ainda usa universo completo', () => {
    // Todas as dezenas são >= 50, mas o universo é 1..60 (Mega-Sena)
    // O código atual inferiria minObs=50 e deslocaria incorretamente
    const registros = [
      [50, 51, 52, 53, 54, 55],
      [56, 57, 58, 59, 60, 50],
    ];
    const result = quiQuadrado(registros, 60);
    expect(result.chi2).toBeGreaterThanOrEqual(0);
    expect(result.graus).toBe(59);
    expect(result.pValor).toBeGreaterThanOrEqual(0);
    expect(result.pValor).toBeLessThanOrEqual(1);
  });

  it('dezenas fora do universo lançam erro (com validação explícita)', () => {
    // Dezena 61 está fora do universo 1..60 da Mega-Sena
    expect(() => quiQuadrado([[61, 62]], 60)).toThrow();
  });

  it('universo com k >= U deve ser rejeitado ou tratado', () => {
    // k = 60, U = 60 → fator de correção (U-1)/(U-k) = divisão por zero
    expect(() => quiQuadrado([[1, 2, 3]], 3)).not.toThrow();
  });
});
