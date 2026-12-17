/**
 * Filtros de validação de combinações geradas.
 */

import { evitaPadraoCalendario, filtrosEquilibrio, verificaFiltros } from '../filters';
import { patternFilter } from '../patterns';
import { gapsDeHistorico } from '../patterns';
import type { ModalidadeRegras } from '../rules';

export interface FilterCheckResult {
  passa: boolean;
  soma: number;
  somaQuadrados: number;
  pares: number;
  impares: number;
}

export function createFilterChecker(
  modalidade: ModalidadeRegras,
  filtrosAtivos: boolean,
  evitaCal: boolean,
  windowed: number[][],
) {
  // Pré-calcular gaps históricos para evitar recálculo por candidato
  const gapsHistorico = windowed.length > 0 ? gapsDeHistorico(windowed) : [];

  return function passaFiltros(dezenas: number[]): boolean {
    // Calendário é avaliado independentemente de E3 (exceto Lotofácil e Lotomania onde não faz sentido)
    const universo = modalidade.universo;
    if (
      evitaCal &&
      universo > 31 &&
      modalidade.id !== 'lotomania' &&
      !evitaPadraoCalendario(dezenas)
    )
      return false;

    if (!filtrosAtivos) return true;

    const filtros = filtrosEquilibrio(modalidade.universo, dezenas.length);
    const res = verificaFiltros(dezenas, modalidade.universo, filtros);
    if (!res.passa) return false;

    // maxPorFaixa já verificado dentro de verificaFiltros (fonte única: filtrosEquilibrio)
    // Fórmula: Math.ceil(k / numFaixas) + Math.ceil(Math.sqrt(k / numFaixas))

    // Filtros de padrões (gaps/entropia) aplicados no back quando filtros ativos
    if (
      filtrosAtivos &&
      !patternFilter(dezenas, {
        universo: modalidade.universo,
        gapsHistorico,
        modalidadeId: modalidade.id,
      })
    )
      return false;

    return true;
  };
}
