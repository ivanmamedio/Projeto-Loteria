/**
 * Regras oficiais das 4 modalidades de loteria da CAIXA.
 *
 * Fonte oficial: https://loterias.caixa.gov.br/ — consultada em 2026-10-23.
 * Campos extraídos das páginas "Como jogar"/"Apostas" de cada modalidade:
 *   - Mega-Sena:     https://loterias.caixa.gov.br/Paginas/Mega-Sena.aspx
 *   - Lotofácil:     https://loterias.caixa.gov.br/Paginas/LOTOFACIL.aspx
 *   - Quina:         https://loterias.caixa.gov.br/Paginas/QUINA.aspx
 *   - Lotomania:     https://loterias.caixa.gov.br/Paginas/Lotomania.aspx
 *
 * Definições:
 *   - universo: quantidade de dezenas disponíveis no volante de apostas.
 *   - dezenasSorteadas: quantidade de dezenas que a CAIXA extrai no sorteio.
 *   - minDezenas / maxDezenas: faixa de dezenas que o apostador pode marcar.
 *   - premiacao: faixas de prêmio, por quantidade de acertos.
 *   - concursosTeimosinha: quantidade de concursos consecutivos para a teimosinha.
 */

import type { ModalidadeId } from './types';

export type { ModalidadeId };

export interface Premiacao {
  readonly aceitos: number;
  readonly descricao: string;
}

export interface ModalidadeRegras {
  readonly id: ModalidadeId;
  readonly nome: string;
  readonly universo: number;
  readonly dezenasSorteadas: number;
  readonly minDezenas: number;
  readonly maxDezenas: number;
  readonly premiacao: readonly Premiacao[];
  readonly concursosTeimosinha: readonly number[];
  readonly precoMinimo: string;
  readonly precoReferenciaData: string; // Data de confirmação do preço (YYYY-MM-DD)
}

/**
 * Regras oficiais da CAIXA, confirmadas em 2026-10-23.
 *
 * Limites de aposta (volante):
 *   - Mega-Sena:     6 a 20 dezenas (1, 6 = R$ 6,00; mais de 6 = R$ 6,00 por combinação de 6)
 *   - Lotofácil:     15 a 20 dezenas (15 = R$ 3,50; mais de 15 = R$ 3,50 por combinação)
 *   - Quina:         5 a 15 dezenas (5 = R$ 3,00; mais de 5 = R$ 3,00 por combinação)
 *   - Lotomania:     50 dezenas fixo (R$ 3,00 único preço)
 */
export const MODALIDADES: ReadonlyArray<ModalidadeRegras> = [
  {
    id: 'mega-sena',
    nome: 'Mega-Sena',
    universo: 60,
    dezenasSorteadas: 6,
    minDezenas: 6,
    maxDezenas: 20,
    precoMinimo: 'R$ 6,00',
    precoReferenciaData: '2026-10-23',
    premiacao: [
      { aceitos: 6, descricao: 'Sena' },
      { aceitos: 5, descricao: 'Quina' },
      { aceitos: 4, descricao: 'Quadra' },
    ],
    concursosTeimosinha: [2, 3, 4, 6, 8, 9, 12],
  },
  {
    id: 'lotofacil',
    nome: 'Lotofácil',
    universo: 25,
    dezenasSorteadas: 15,
    minDezenas: 15,
    maxDezenas: 20,
    precoMinimo: 'R$ 3,50',
    precoReferenciaData: '2026-10-23',
    premiacao: [
      { aceitos: 15, descricao: '15 acertos' },
      { aceitos: 14, descricao: '14 acertos' },
      { aceitos: 13, descricao: '13 acertos' },
      { aceitos: 12, descricao: '12 acertos' },
      { aceitos: 11, descricao: '11 acertos' },
    ],
    concursosTeimosinha: [2, 3, 4, 6, 8, 9, 12, 18, 24],
  },
  {
    id: 'quina',
    nome: 'Quina',
    universo: 80,
    dezenasSorteadas: 5,
    minDezenas: 5,
    maxDezenas: 15,
    precoMinimo: 'R$ 3,00',
    precoReferenciaData: '2026-10-23',
    premiacao: [
      { aceitos: 5, descricao: 'Quina' },
      { aceitos: 4, descricao: 'Quadra' },
      { aceitos: 3, descricao: 'Terno' },
      { aceitos: 2, descricao: 'Duque' },
    ],
    concursosTeimosinha: [3, 6, 12, 18, 24],
  },
  {
    id: 'lotomania',
    nome: 'Lotomania',
    universo: 100,
    dezenasSorteadas: 20,
    minDezenas: 50,
    maxDezenas: 50,
    precoMinimo: 'R$ 3,00',
    precoReferenciaData: '2026-10-23',
    premiacao: [
      { aceitos: 20, descricao: '20 acertos' },
      { aceitos: 19, descricao: '19 acertos' },
      { aceitos: 18, descricao: '18 acertos' },
      { aceitos: 17, descricao: '17 acertos' },
      { aceitos: 16, descricao: '16 acertos' },
      { aceitos: 15, descricao: '15 acertos' },
      { aceitos: 0, descricao: '0 acertos' },
    ],
    concursosTeimosinha: [2, 3, 4, 6, 8, 9, 12],
  },
];

/** Lista de IDs válidos de modalidades (para uso em runtime). */
export const MODALIDADES_VALIDAS: readonly ModalidadeId[] = MODALIDADES.map((m) => m.id);

/** Recupera as regras de uma modalidade pelo seu ID. */
export function modalidadePorId(id: ModalidadeId): ModalidadeRegras {
  const regras = MODALIDADES.find((modalidade) => modalidade.id === id);
  if (!regras) {
    throw new Error(`Modalidade desconhecida: ${id}`);
  }
  return regras;
}

/** Retorna o valor mínimo do universo de dezenas para uma modalidade. */
export function minUniverso(id: ModalidadeId): number {
  return id === 'lotomania' ? 0 : 1;
}

export function maxUniverso(id: ModalidadeId): number {
  const regras = modalidadePorId(id);
  // Lotomania: universo é 100 números (0-99), max é 99
  if (id === 'lotomania') return 99;
  return regras.universo;
}

/** Retorna array com todas as dezenas possíveis do universo de uma modalidade. */
export function dezenasDoUniverso(id: ModalidadeId): number[] {
  const min = minUniverso(id);
  const max = maxUniverso(id);
  return Array.from({ length: max - min + 1 }, (_, i) => min + i);
}

/**
 * Retorna regras simplificadas derivadas de MODALIDADES (fonte única).
 * Usado para cálculos de probabilidade que precisam formato compacto.
 */
export function getRulesSpec() {
  return MODALIDADES.reduce(
    (acc, m) => {
      acc[m.id] = {
        name: m.nome,
        min: m.id === 'lotomania' ? 0 : 1,
        max: m.universo,
        drawSize: m.dezenasSorteadas,
        bet: { min: m.minDezenas, max: m.maxDezenas, default: m.minDezenas },
      };
      return acc;
    },
    {} as Record<
      ModalidadeId,
      {
        name: string;
        min: number;
        max: number;
        drawSize: number;
        bet: { min: number; max: number; default: number };
      }
    >,
  );
}
