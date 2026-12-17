/**
 * Filtros de equilíbrio (E3) — QUANTIS CALIBRADOS via Monte Carlo
 *
 * Gerado automaticamente por scripts/calibrate-filters.ts
 * N = 100.000 simulações por modalidade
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
  'mega-sena:6': {
    soma: { min: 130, max: 235 },
    somaQuadrados: { min: 4146, max: 10737 },
    pares: { min: 2, max: 4 },
    impares: { min: 2, max: 4 },
    maxPorFaixa: 2,
  },
  'lotofacil:15': {
    soma: { min: 172, max: 218 },
    somaQuadrados: { min: 2686, max: 3936 },
    pares: { min: 6, max: 9 },
    impares: { min: 6, max: 9 },
    maxPorFaixa: 8,
  },
  'quina:5': {
    soma: { min: 137, max: 267 },
    somaQuadrados: { min: 5487, max: 16420 },
    pares: { min: 1, max: 4 },
    impares: { min: 1, max: 4 },
    maxPorFaixa: 2,
  },
  'lotomania:50': {
    soma: { min: 2289, max: 2662 },
    somaQuadrados: { min: 145093, max: 183237 },
    pares: { min: 22, max: 28 },
    impares: { min: 22, max: 28 },
    maxPorFaixa: 8,
  },
};

export function obterFiltrosCalibrados(
  modalidadeId: string,
  tamanhoAposta: number,
): FiltrosCalibrados | undefined {
  const chave = `${modalidadeId}:${tamanhoAposta}`;
  return FILTROS_CALIBRADOS[chave];
}
