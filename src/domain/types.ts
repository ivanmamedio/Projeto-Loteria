export type ModalidadeId = 'mega-sena' | 'lotofacil' | 'quina' | 'lotomania';

export interface Draw {
  readonly concurso: number;
  readonly data: string;
  readonly dezenas: readonly number[];
}

export interface GameRequest {
  readonly modalidade: ModalidadeId;
  readonly dezenasMarcadas: readonly number[];
  readonly quantidade?: number;
  readonly tamanhoAposta?: number;
  readonly opcoes?: Record<string, unknown>;
  /**
   * Histórico de sorteios usados para estratégias baseadas em frequência/atraso (E1/E2).
   * Cada sorteio é um array de dezenas sorteadas.
   * Se não fornecido, o motor opera sem histórico (pesos uniformes E0).
   */
  readonly historico?: readonly number[][];
}

export interface Game {
  readonly id: string;
  readonly dezenas: readonly number[];
  readonly timestamp: string;
  readonly modalidade: ModalidadeId;
}

export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string };
