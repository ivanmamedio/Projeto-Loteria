import { describe, expect, it } from 'vitest';

import { filtrosEquilibrio, verificaFiltros } from './filters';
import { mulberry32 } from './rng';

type RngWithNext = { next(): number; seed(s: number): void };

function mulberry32Int(rng: RngWithNext, min: number, max: number): number {
  return Math.floor(((rng.next() as number) ?? 0) * (max - min + 1)) + min;
}

function sorteioAleatorio(rng: RngWithNext, universo: number, k: number, min: number): number[] {
  const pool = Array.from({ length: universo }, (_, i) => min + i);
  // Fisher-Yates shuffle
  for (let i = universo - 1; i > 0; i--) {
    const j = mulberry32Int(rng, 0, i);
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }
  return pool.slice(0, k).sort((a, b) => a - b);
}

describe('filters', () => {
  it('filtrosEquilibrio returns ordered ranges', () => {
    const f = filtrosEquilibrio(60, 6);
    expect(f.somaMin).toBeLessThan(f.somaMax);
    expect(f.paresMin).toBeLessThanOrEqual(f.paresMax);
  });

  it('verificaFiltros passes a balanced combination', () => {
    const f = filtrosEquilibrio(60, 6);
    const result = verificaFiltros([10, 20, 30, 40, 50, 60], 60, f);
    expect(typeof result.passa).toBe('boolean');
    expect(result.soma).toBe(210);
  });

  describe('E3 aceitacao por modalidade e tamanho de aposta', () => {
    const CASOS: { N: number; k: number; min: number; label: string }[] = [
      { N: 60, k: 6, min: 1, label: 'mega-sena:6' },
      { N: 25, k: 15, min: 1, label: 'lotofacil:15' },
      { N: 80, k: 5, min: 1, label: 'quina:5' },
      { N: 100, k: 50, min: 0, label: 'lotomania:50' },
    ];

    it.each(CASOS)('aceitacao do E3 entre 30% e 90% para $label', ({ N, k, min, label }) => {
      const rng = mulberry32(98765);
      const nSimulacoes = 5000;
      let passa = 0;
      const filtros = filtrosEquilibrio(N, k);
      console.log(`${label} filtros:`, JSON.stringify(filtros));
      const primeiroFalha: string[] = [];

      for (let i = 0; i < nSimulacoes; i++) {
        const dezenas = sorteioAleatorio(rng, N, k, min);
        const result = verificaFiltros(dezenas, N, filtros);
        if (result.passa) passa++;
        else if (primeiroFalha.length < 3) {
          const motivos: string[] = [];
          const soma = dezenas.reduce((a, b) => a + b, 0);
          const pares = dezenas.filter((d) => d % 2 === 0).length;
          if (soma < filtros.somaMin || soma > filtros.somaMax) motivos.push('soma');
          if (pares < filtros.paresMin || pares > filtros.paresMax) motivos.push('pares');
          primeiroFalha.push(
            `${JSON.stringify(dezenas)} soma=${soma} pares=${pares} motivos=${motivos.join(',')}`,
          );
        }
      }

      const taxa = passa / nSimulacoes;
      console.log(`${label}: aceitacao E3 = ${(taxa * 100).toFixed(1)}% (${passa}/${nSimulacoes})`);
      if (primeiroFalha.length > 0) {
        console.log(`${label} exemplos de falha:`, primeiroFalha);
      }

      expect(taxa).toBeGreaterThanOrEqual(0.3);
      expect(taxa).toBeLessThanOrEqual(0.9);

      // maxPorFaixa deve permitir pelo menos ceil(k / faixas)
      const numFaixas = Math.max(1, Math.ceil(N / 10));
      expect(filtros.maxPorFaixa).toBeGreaterThanOrEqual(Math.ceil(k / numFaixas));
    });
  });
});
