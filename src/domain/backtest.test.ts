import { describe, expect, it } from 'vitest';

import { backtestWalkForward } from './backtest';
import { mulberry32 } from './rng';

type RngWithNext = { next(): number; seed(s: number): void };

function mulberry32Int(rng: RngWithNext, min: number, max: number): number {
  return Math.floor(((rng.next() as number) ?? 0) * (max - min + 1)) + min;
}

function generateRandomSorteio(rng: RngWithNext, k: number, universo: number, min = 1): number[] {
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

describe('backtest', () => {
  it('backtestWalkForward returns valid structure', () => {
    const rng = mulberry32(12345);
    // Histórico sintético pequeno para teste rápido
    const hist: number[][] = [];
    for (let i = 0; i < 120; i++) {
      hist.push(generateRandomSorteio(rng, 15, 25, 1));
    }

    const result = backtestWalkForward(hist, 'lotofacil', 100, 10, ['E0'], 42);

    expect(result.modalidade).toBe('lotofacil');
    expect(result.universo).toBe(25);
    expect(result.k).toBe(15);
    expect(result.nTestes).toBe(10);
    expect(result.estrategiaUsada).toBe('E0');
    expect(result.janela).toBe(100);
    expect(typeof result.mediaAcertosObservada).toBe('number');
    expect(typeof result.mediaAcertosEsperada).toBe('number');
    expect(typeof result.taxaAceitacaoMedia).toBe('number');
    expect(result.quiQuadrado).toHaveProperty('chi2');
    expect(result.quiQuadrado).toHaveProperty('graus');
    expect(result.quiQuadrado).toHaveProperty('pValor');
  });

  it('backtestWalkForward throws on insufficient history', () => {
    const rng = mulberry32(67890);
    const hist: number[][] = [];
    for (let i = 0; i < 50; i++) {
      hist.push(generateRandomSorteio(rng, 15, 25, 1));
    }

    expect(() => backtestWalkForward(hist, 'lotofacil', 100, 10, ['E0'], 42)).toThrow();
  });

  it('backtestWalkForward is deterministic with same seed', () => {
    const rng = mulberry32(55555);
    const hist: number[][] = [];
    for (let i = 0; i < 120; i++) {
      hist.push(generateRandomSorteio(rng, 15, 25, 1));
    }

    const r1 = backtestWalkForward(hist, 'lotofacil', 100, 10, ['E0'], 42);
    const r2 = backtestWalkForward(hist, 'lotofacil', 100, 10, ['E0'], 42);

    expect(r1.mediaAcertosObservada).toBe(r2.mediaAcertosObservada);
    expect(r1.quiQuadrado.chi2).toBe(r2.quiQuadrado.chi2);
  });
});
