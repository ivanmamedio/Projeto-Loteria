import { describe, expect, it } from 'vitest';

import {
  atrasoAcumulado,
  distribuicaoAcertos,
  frequenciaDezenas,
  gapMedioTeorico,
  hitsEsperados,
  mediaSomaTeorica,
  pValorQuiQuadrado,
  paridadeEsperada,
  quiQuadrado,
  valorZ,
  varianciaAcertos,
  varianciaSomaDezenas,
  varianciaSomaTeorica,
} from './stats';

describe('STAT-04: Testes de referência estatística (determinísticos)', () => {
  describe('frequenciaDezenas', () => {
    it('contagem exata em histórico artificial conhecido', () => {
      const historico: number[][] = [
        [1, 2, 3, 4, 5, 6],
        [1, 2, 3, 7, 8, 9],
        [4, 5, 6, 7, 8, 9],
      ];
      const freq = frequenciaDezenas(historico);
      expect(freq[1]).toBe(2);
      expect(freq[2]).toBe(2);
      expect(freq[3]).toBe(2);
      expect(freq[4]).toBe(2);
      expect(freq[5]).toBe(2);
      expect(freq[6]).toBe(2);
      expect(freq[7]).toBe(2);
      expect(freq[8]).toBe(2);
      expect(freq[9]).toBe(2);
      expect(freq[10]).toBeUndefined();
    });
  });

  describe('atrasoAcumulado', () => {
    it('atraso zero quando dezena aparece no último concurso', () => {
      const historico: number[][] = [
        [1, 2, 3, 4, 5, 6],
        [7, 8, 9, 10, 11, 12],
        [1, 13, 14, 15, 16, 17],
      ];
      expect(atrasoAcumulado(historico, 1)).toBe(0);
    });

    it('atraso N quando dezena nunca apareceu', () => {
      const historico: number[][] = [
        [1, 2, 3, 4, 5, 6],
        [7, 8, 9, 10, 11, 12],
      ];
      expect(atrasoAcumulado(historico, 99)).toBe(2);
    });

    it('atraso correto para dezena que apareceu há 2 concursos', () => {
      const historico: number[][] = [
        [1, 2, 3, 4, 5, 6],
        [7, 8, 9, 10, 11, 12],
        [13, 14, 15, 16, 17, 18],
      ];
      expect(atrasoAcumulado(historico, 1)).toBe(2);
    });

    it('atraso zero para histórico vazio', () => {
      expect(atrasoAcumulado([], 1)).toBe(0);
    });
  });

  describe('valorZ', () => {
    it('z = 0 quando observado igual esperado', () => {
      expect(valorZ(10, 10, 2)).toBe(0);
    });

    it('z positivo quando observado > esperado', () => {
      expect(valorZ(12, 10, 2)).toBe(1);
    });

    it('z negativo quando observado < esperado', () => {
      expect(valorZ(8, 10, 2)).toBe(-1);
    });

    it('z = 0 quando desvio padrão é 0 (evita divisão por zero)', () => {
      expect(valorZ(5, 3, 0)).toBe(0);
    });
  });

  describe('quiQuadrado', () => {
    it('chi2 = 0 quando distribuição é perfeitamente uniforme', () => {
      // 4 sorteios de 2 dezenas de universo 4, cada dezena aparece exatamente 2 vezes
      const historico: number[][] = [
        [1, 2],
        [3, 4],
        [1, 2],
        [3, 4],
      ];
      const result = quiQuadrado(historico, 4);
      expect(result.chi2).toBeCloseTo(0, 5);
      expect(result.pValor).toBeCloseTo(1, 5);
    });

    it('chi2 > 0 quando distribuição não é uniforme', () => {
      const historico: number[][] = [
        [1, 2],
        [1, 2],
        [1, 2],
        [3, 4],
      ];
      const result = quiQuadrado(historico, 4);
      expect(result.chi2).toBeGreaterThan(0);
      expect(result.pValor).toBeLessThan(1);
    });

    it('graus de liberdade = universo - 1', () => {
      const historico: number[][] = [
        [1, 2],
        [3, 4],
      ];
      const result = quiQuadrado(historico, 4);
      expect(result.graus).toBe(3);
    });
  });

  describe('varianciaSomaDezenas', () => {
    it('variância de somas idênticas = 0', () => {
      const historico: number[][] = [
        [1, 2, 3],
        [1, 2, 3],
        [1, 2, 3],
      ];
      expect(varianciaSomaDezenas(historico, 10)).toBe(0);
    });

    it('variância > 0 quando somas diferem', () => {
      const historico: number[][] = [
        [1, 2, 3],
        [4, 5, 6],
      ];
      expect(varianciaSomaDezenas(historico, 10)).toBeGreaterThan(0);
    });
  });

  describe('mediaSomaTeorica', () => {
    it('mega-sena: média teórica = 6 * 30.5 = 183', () => {
      expect(mediaSomaTeorica(60, 6)).toBe(183);
    });

    it('lotofacil: média teórica = 15 * 13 = 195', () => {
      expect(mediaSomaTeorica(25, 15)).toBe(195);
    });

    it('quina: média teórica = 5 * 40.5 = 202.5', () => {
      expect(mediaSomaTeorica(80, 5)).toBe(202.5);
    });

    it('lotomania (0-99): média teórica = 20 * 49.5 = 990', () => {
      expect(mediaSomaTeorica(100, 20)).toBe(990);
    });
  });

  describe('varianciaSomaTeorica', () => {
    it('variância teórica > 0 para mega-sena', () => {
      const v = varianciaSomaTeorica(60, 6);
      expect(v).toBeGreaterThan(0);
      expect(Number.isFinite(v)).toBe(true);
    });

    it('variância teórica = 0 quando universo <= sorteados', () => {
      expect(varianciaSomaTeorica(5, 5)).toBe(0);
    });
  });

  describe('gapMedioTeorico', () => {
    it('mega-sena: gap médio teórico = 61/7 ≈ 8.71', () => {
      expect(gapMedioTeorico(60, 6)).toBeCloseTo(61 / 7, 5);
    });

    it('lotomania (0-99): gap médio teórico = 100/21 ≈ 4.76', () => {
      expect(gapMedioTeorico(100, 20)).toBeCloseTo(100 / 21, 5);
    });
  });

  describe('paridadeEsperada', () => {
    it('mega-sena: pares esperados = 6 * 30/60 = 3', () => {
      const p = paridadeEsperada(60, 6);
      expect(p.pares).toBe(3);
      expect(p.impares).toBe(3);
    });

    it('lotomania: pares esperados = 20 * 50/100 = 10', () => {
      const p = paridadeEsperada(100, 20);
      expect(p.pares).toBe(10);
      expect(p.impares).toBe(10);
    });
  });

  describe('hitsEsperados e varianciaAcertos', () => {
    it('mega-sena: hits esperados = 6 * 6 / 60 = 0.6', () => {
      expect(hitsEsperados(60, 6, 6)).toBe(0.6);
    });

    it('lotofacil: hits esperados = 15 * 15 / 25 = 9', () => {
      expect(hitsEsperados(25, 15, 15)).toBe(9);
    });

    it('variancia de acertos > 0', () => {
      const v = varianciaAcertos(60, 6, 6);
      expect(v).toBeGreaterThan(0);
    });
  });

  describe('distribuicaoAcertos', () => {
    it('soma de probabilidades = 1 para mega-sena', () => {
      const dist = distribuicaoAcertos(60, 6, 6);
      const soma = dist.reduce((a, b) => a + b.probabilidade, 0);
      expect(soma).toBeCloseTo(1, 10);
    });

    it('distribuição tem 7 entradas (0 a 6 acertos) para mega-sena', () => {
      const dist = distribuicaoAcertos(60, 6, 6);
      expect(dist.length).toBe(7);
    });
  });

  describe('pValorQuiQuadrado', () => {
    it('p-valor próximo de 1 para chi2 muito pequeno', () => {
      expect(pValorQuiQuadrado(0.001, 5)).toBeCloseTo(1, 4);
    });

    it('p-valor próximo de 0 para chi2 muito grande', () => {
      expect(pValorQuiQuadrado(100, 5)).toBeLessThan(0.001);
    });

    it('p-valor intermediário para caso conhecido', () => {
      // chi2 = 3.84, gl = 1 → p ≈ 0.05
      const p = pValorQuiQuadrado(3.84, 1);
      expect(p).toBeCloseTo(0.05, 2);
    });
  });
});
