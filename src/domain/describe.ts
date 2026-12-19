/**
 * Resumo educativo de cada jogo.
 * Referência: tasks_loteria.md — T4.6 (describe.ts)
 */

import { analyzeFibonacciDistribution } from './fibonacci';
import { oneIn } from './probability';
import type { ModalidadeId } from './rules';
import { modalidadePorId } from './rules';

export const PALAVRAS_PROIBIDAS = [
  'garantido',
  'garantia',
  'ganhar',
  'lucro',
  'sorte',
  'milionario',
  'milionário',
] as const;

export interface DescricaoJogo {
  jogo: {
    dezenas: number[];
    id: string;
    timestamp: string;
  };
  modalidade: {
    nome: string;
    preco: string;
    universo: number;
    sorteio: number;
    probabilidade: string;
  };
  resumo: string;
}

/**
 * Gera uma descrição educativa de um jogo.
 */
export function descreverJogo(
  jogo: { dezenas: number[]; id: string; timestamp: string },
  modalidadeId: ModalidadeId,
  tamanhoAposta?: number, // tamanho da aposta (ex: 6, 7, 8... para Mega-Sena)
): DescricaoJogo {
  const modalidade = modalidadePorId(modalidadeId);

  // Calcular probabilidade exata (hipergeométrica) para o prêmio máximo
  // P(X = dezenasSorteadas) = C(dezenasSorteadas, dezenasSorteadas) * C(universo - dezenasSorteadas, aposta - dezenasSorteadas) / C(universo, aposta)
  // Usar tamanhoAposta se fornecido, senão minDezenas da modalidade (tamanho padrão da aposta)
  const aposta = tamanhoAposta ?? modalidade.minDezenas;

  // Lotomania tem DOIS prêmios máximos: 20 acertos E 0 acertos
  // Para outras modalidades, apenas o acerto máximo
  let denominador: bigint;
  if (modalidade.id === 'lotomania') {
    // P(20 acertos) + P(0 acertos), com 1/d = 1/p20 + 1/p0
    const p20 = oneIn(
      modalidade.universo,
      aposta,
      modalidade.dezenasSorteadas,
      modalidade.dezenasSorteadas,
    );
    const p0 = oneIn(modalidade.universo, aposta, modalidade.dezenasSorteadas, 0);
    // Soma das PROBABILIDADES: 1/d = 1/p20 + 1/p0  →  d = p20·p0 / (p20 + p0) (arredondado)
    const soma = p20 + p0;
    denominador = soma > 0n ? (2n * p20 * p0 + soma) / (2n * soma) : 0n;
  } else {
    denominador = oneIn(
      modalidade.universo,
      aposta,
      modalidade.dezenasSorteadas,
      modalidade.dezenasSorteadas,
    );
  }
  const probabilidade = denominador > 0n ? `1 em ${denominador.toLocaleString('pt-BR')}` : '—';

  // Análise de Fibonacci (educativa, não altera probabilidade)
  const fibAnalysis = analyzeFibonacciDistribution(jogo.dezenas, modalidade.universo);
  const fibInfo =
    fibAnalysis.fibonacciCount > 0
      ? `${fibAnalysis.fibonacciCount} dezenas de Fibonacci (${fibAnalysis.fibonacciNumbers.join(', ')})`
      : 'Nenhuma dezena de Fibonacci';

  // Pares/ímpares
  const pares = jogo.dezenas.filter((d) => d % 2 === 0).length;
  const impares = jogo.dezenas.length - pares;

  // Soma
  const soma = jogo.dezenas.reduce((a, b) => a + b, 0);

  // Maior sequência consecutiva
  const sorted = [...jogo.dezenas].sort((a, b) => a - b);
  let maxSeq = 1;
  let currentSeq = 1;
  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i];
    const prev = sorted[i - 1];
    if ((current ?? 0) === (prev ?? 0) + 1) {
      currentSeq++;
      maxSeq = Math.max(maxSeq, currentSeq);
    } else {
      currentSeq = 1;
    }
  }

  const probabilidadeTexto =
    modalidade.id === 'lotomania'
      ? `Probabilidade de prêmio máximo (20 ou 0 acertos): ${probabilidade}`
      : `Probabilidade de acertar todas: ${probabilidade}`;
  const resumo = `Jogo com ${jogo.dezenas.length} dezenas (${pares} pares, ${impares} ímpares) · Soma: ${soma} · Maior sequência: ${maxSeq} · ${fibInfo} · ${probabilidadeTexto}. Isto descreve o jogo; não altera sua probabilidade.`;

  return {
    jogo: {
      dezenas: jogo.dezenas,
      id: jogo.id,
      timestamp: jogo.timestamp,
    },
    modalidade: {
      nome: modalidade.nome,
      preco: modalidade.precoMinimo,
      universo: modalidade.universo,
      sorteio: modalidade.dezenasSorteadas,
      probabilidade,
    },
    resumo,
  };
}
