/**
 * Algoritmo version.
 * Referência: tasks_loteria.md — T0.3 (confirmação das regras)
 *
 * Versão do algoritmo usado para gerar jogos e calcular probabilidades.
 * Suba a versão sempre que houver mudança nas regras, métodos ou fórmulas.
 */
export const ALGORITHM_VERSION = '0.2.0' as const;

export interface ChangelogEntry {
  version: string;
  date: string;
  changes: string[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '0.2.0',
    date: '2026-12-16',
    changes: [
      'Corrige tamanho padrão da aposta por modalidade (minDezenas) - A1.',
      'Corrige faixa de dezenas válidas para Lotomania (0-99) - A2.',
      'Adiciona campo fallback ao meta do gerador (A3).',
      'Calibra faixa de soma dos quadrados por simulação - A4.',
      'Unifica fonte de verdade de maxPorFaixa (remove duplicação) - A5.',
      'Remove patternWeights do caminho E1/E2 - A6.',
      'Interpretação de estratégias explícita, sem aliases frágeis - A7.',
      'sampleWeighted rejeita pesos inválidos e lança erro se houver menos que k - A8.',
      'Remove sampleWeightedSort duplicada e corrige comentário - A9.',
      'Evita calendário não aplica em Lotomania - A10.',
      'Documenta equivalência entre distância de Hamming e sobreposição - A11.',
      'Remove console.log do worker em produção - E3.',
    ],
  },
  {
    version: ALGORITHM_VERSION,
    date: new Date().toISOString(),
    changes: [
      'Cria projeto Astro + TypeScript puro.',
      'Implementa lógica de amostragem sem reposição (F10).',
      'Adiciona filtros de equilíbrio (F11).',
      'Implementa geração de lotes (F12).',
    ],
  },
];
