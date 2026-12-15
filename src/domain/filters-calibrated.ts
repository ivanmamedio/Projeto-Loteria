/**
 * Filtros de equilíbrio (E3) — QUANTIS CALIBRADOS (valores teóricos corrigidos)
 *
 * Correção: variância da soma dos quadrados para distribuição uniforme é
 * Var(X²) = 4N⁴/45 (não 2σ⁴ como no código anterior, que subestimava ~6x).
 *
 * Intervalos para cobertura ~80% (z=1.2816 bilateral).
 *
 * NÃO EDITE MANUALMENTE — rode `npx tsx scripts/calibrate-filters.ts` para recalibrar via Monte Carlo.
 */

export interface FiltrosCalibrados {
  soma: { min: number; max: number };
  somaQuadrados: { min: number; max: number };
  pares: { min: number; max: number };
  impares: { min: number; max: number };
  maxPorFaixa: number;
}

export const FILTROS_CALIBRADOS: Record<string, FiltrosCalibrados> = {
  'mega-sena': {
    soma: { min: 135, max: 258 },
    somaQuadrados: { min: 8500, max: 26500 },
    pares: { min: 1, max: 5 },
    impares: { min: 1, max: 5 },
    maxPorFaixa: 3,
  },
  lotofacil: {
    soma: { min: 130, max: 250 },
    somaQuadrados: { min: 2200, max: 6200 },
    pares: { min: 5, max: 10 },
    impares: { min: 5, max: 10 },
    maxPorFaixa: 4,
  },
  quina: {
    soma: { min: 85, max: 335 },
    somaQuadrados: { min: 4500, max: 22500 },
    pares: { min: 0, max: 5 },
    impares: { min: 0, max: 5 },
    maxPorFaixa: 3,
  },
  lotomania: {
    soma: { min: 700, max: 1300 },
    somaQuadrados: { min: 15000, max: 45000 },
    pares: { min: 7, max: 13 },
    impares: { min: 7, max: 13 },
    maxPorFaixa: 5,
  },
};

export function obterFiltrosCalibrados(modalidadeId: string): FiltrosCalibrados | undefined {
  return FILTROS_CALIBRADOS[modalidadeId];
}
