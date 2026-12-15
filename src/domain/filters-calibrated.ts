/**
 * Filtros de equilíbrio (E3) — QUANTIS CALIBRADOS via Monte Carlo
 *
 * Gerado automaticamente por scripts/calibrate-filters.ts
 * N = 500.000 simulações por modalidade
 * Cobertura alvo: 80% (intervalo central)
 *
 * NÃO EDITE MANUALMENTE — rode `npx tsx scripts/calibrate-filters.ts` para recalibrar.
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
    soma: { min: 130, max: 236 },
    somaQuadrados: { min: 4124, max: 10753 },
    pares: { min: 2, max: 4 },
    impares: { min: 2, max: 4 },
    maxPorFaixa: 2,
  },
  lotofacil: {
    soma: { min: 172, max: 218 },
    somaQuadrados: { min: 2686, max: 3937 },
    pares: { min: 6, max: 9 },
    impares: { min: 6, max: 9 },
    maxPorFaixa: 8,
  },
  quina: {
    soma: { min: 137, max: 268 },
    somaQuadrados: { min: 5511, max: 16471 },
    pares: { min: 1, max: 4 },
    impares: { min: 1, max: 4 },
    maxPorFaixa: 2,
  },
  lotomania: {
    soma: { min: 841, max: 1139 },
    somaQuadrados: { min: 50531, max: 81110 },
    pares: { min: 7, max: 13 },
    impares: { min: 7, max: 13 },
    maxPorFaixa: 4,
  },
};

export function obterFiltrosCalibrados(modalidadeId: string): FiltrosCalibrados | undefined {
  return FILTROS_CALIBRADOS[modalidadeId];
}
