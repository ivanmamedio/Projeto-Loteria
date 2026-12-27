/**
 * Parse e validação da request de geração.
 * Usa guards.ts como fonte única de validação (evita duplicação/divergência).
 */

import {
  sanitizarDezenas,
  validarDezenasUniverso,
  validarHistorico,
  validarParametrosGeracao,
} from '../guards';
import type { GameRequest, ModalidadeId } from '../types';

export function parseRequest(input: unknown): GameRequest {
  if (typeof input !== 'object' || input === null) {
    throw new Error('Request inválida: deve ser um objeto.');
  }

  const obj = input as Record<string, unknown>;

  if (typeof obj.modalidade !== 'string') {
    throw new Error('Falta o campo `modalidade`.');
  }
  const modalidadeId = obj.modalidade as ModalidadeId;

  if (!Array.isArray(obj.dezenasMarcadas)) {
    throw new Error('Falta o campo `dezenasMarcadas`.');
  }

  // Sanitizar e validar dezenas via guards (fonte única)
  const dezenas = sanitizarDezenas(obj.dezenasMarcadas);
  const validacaoDezenas = validarDezenasUniverso(modalidadeId, dezenas);
  if (!validacaoDezenas.valido) {
    throw new Error(validacaoDezenas.erro);
  }

  if (dezenas.length === 0) {
    throw new Error('Nenhuma dezena válida fornecida.');
  }

  // Validar parâmetros de geração via guards (fonte única)
  const quantidade = obj.quantidade !== undefined ? Number(obj.quantidade) : undefined;
  const tamanhoAposta = obj.tamanhoAposta !== undefined ? Number(obj.tamanhoAposta) : undefined;
  const validacaoParams = validarParametrosGeracao(
    modalidadeId,
    dezenas,
    tamanhoAposta,
    quantidade,
  );
  if (!validacaoParams.valido) {
    throw new Error(validacaoParams.erro);
  }

  let opcoes: Record<string, unknown> | undefined;
  if (obj.opcoes !== undefined) {
    if (typeof obj.opcoes !== 'object' || obj.opcoes === null) {
      throw new Error('Opções inválidas.');
    }
    opcoes = obj.opcoes as Record<string, unknown>;
  }

  // AUD-03: Preservar histórico quando fornecido, validando antes de retornar
  let historico: readonly number[][] | undefined;
  if (obj.historico !== undefined) {
    if (!Array.isArray(obj.historico)) {
      throw new Error('Histórico deve ser um array de concursos.');
    }
    const validacaoHistorico = validarHistorico(obj.historico as number[][], modalidadeId);
    if (!validacaoHistorico.valido) {
      throw new Error(validacaoHistorico.erro);
    }
    historico = obj.historico as number[][];
  }

  return {
    modalidade: modalidadeId,
    dezenasMarcadas: dezenas,
    ...(quantidade !== undefined ? { quantidade } : {}),
    ...(tamanhoAposta !== undefined ? { tamanhoAposta } : {}),
    ...(opcoes !== undefined ? { opcoes } : {}),
    ...(historico !== undefined ? { historico } : {}),
  } as GameRequest;
}
