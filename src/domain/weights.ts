/**
 * F8–F9 — Frequência ponderada e atraso ponderado.
 * Referência: tasks_loteria.md — F8–F9
 */

export interface DezenaData {
  dezena: number;
  frequencia: number;
}

/**
 * F8: Frequência ponderada (E1 — Mais Frequentes).
 * Quanto maior a frequência, MAIOR o peso da dezena (função crescente).
 *
 * Fórmula canônica (F8): w_i = ((f_i + 1) / (f̄ + 1))^β
 * onde f_i é a frequência da dezena i, f̄ é a média das frequências, β > 0.
 *
 * - Se frequência > média → peso > 1 (prioriza)
 * - Se frequência < média → peso < 1 (desprioriza)
 * - Dezenas que nunca saíram (f=0) recebem peso ((0+1)/(f̄+1))^β
 * - β controla intensidade do viés (default: 1.0)
 */
export function frequenciaPonderada(
  dezenas: number[],
  totalDezenas?: number,
  beta = 1.0,
): Record<number, number> {
  if (dezenas.length === 0) return {};

  const contagem: Record<number, number> = {};

  for (const d of dezenas) {
    contagem[d] = (contagem[d] ?? 0) + 1;
  }

  // Média sobre TODO o universo (incluindo dezenas que nunca saíram)
  // evita viés para cima em dezenas que já apareceram.
  const total = totalDezenas ?? dezenas.length;
  const somaFrequencias = dezenas.length;
  const media = somaFrequencias / total;

  const peso: Record<number, number> = {};
  // Incluir TODO o universo (1..totalDezenas ou chaves de contagem)
  const universo = totalDezenas
    ? Array.from({ length: totalDezenas }, (_, i) => i + 1)
    : Object.keys(contagem).map(Number);

  for (const d of universo) {
    const fNum = contagem[d] ?? 0;
    const pesoV = ((fNum + 1) / (media + 1)) ** beta;
    peso[d] = pesoV;
  }

  return peso;
}

/**
 * F9: Atraso ponderado (E2 — Mais Atrasadas).
 * Quanto maior o atraso, MAIOR o peso da dezena (função crescente).
 *
 * Fórmula canônica (F9): w_i = ((a_i + 1) / (ā + 1))^β
 * onde a_i é o atraso da dezena i, ā é a média dos atrasos, β > 0.
 *
 * - Se atraso > média → peso > 1 (prioriza)
 * - Se atraso < média → peso < 1 (desprioriza)
 * - β controla intensidade do viés (default: 1.0)
 */
export function atrasoPonderado(
  atrasos: Record<number, number>,
  beta = 1.0,
): Record<number, number> {
  const pesos: Record<number, number> = {};

  const valores = Object.values(atrasos);
  if (valores.length === 0) return pesos;

  const media = valores.reduce((s, x) => s + x, 0) / valores.length;

  for (const [dezena, atraso] of Object.entries(atrasos)) {
    const d = Number(dezena);
    // Fórmula F9: ((a_i + 1) / (ā + 1))^β
    const peso = ((atraso + 1) / (media + 1)) ** beta;
    pesos[d] = peso;
  }

  return pesos;
}

/** @deprecated Use atrasoPonderado com beta > 0. Mantido para compatibilidade. */
export function atrasoPonderadoLegado(
  atrasos: Record<number, number>,
  method: 'hyperbolic' | 'exponential' = 'hyperbolic',
  lambda = 30,
  beta = 0.92,
): Record<number, number> {
  const peso: Record<number, number> = {};

  for (const [dezena, atraso] of Object.entries(atrasos)) {
    const a = Number(dezena);
    let p: number;

    if (method === 'hyperbolic') {
      p = 1 / (1 + atraso / lambda);
    } else {
      p = beta ** atraso;
    }

    peso[a] = p;
  }

  return peso;
}
// Spec-aligned helper (reference implementation from tasks_loteria.md §5.6)
export function frequencyWeights(
  f: readonly number[],
  beta: number,
  // Parâmetros opcionais para média teórica sobre todo o universo
  // mediaTeorica = (totalConcursos * dezenasPorSorteio) / universo
  universo?: number,
  totalConcursos?: number,
  dezenasPorSorteio?: number,
): number[] {
  // Se parâmetros do universo fornecidos, usar média teórica (sem viés)
  // Caso contrário, fallback para média empírica sobre o array fornecido
  const mean =
    universo !== undefined && totalConcursos !== undefined && dezenasPorSorteio !== undefined
      ? (totalConcursos * dezenasPorSorteio) / universo
      : f.reduce((s, x) => s + x, 0) / f.length;
  return f.map((x) => ((x + 1) / (mean + 1)) ** beta);
}

// Spec-aligned helper for atraso weights
export function atrasoWeights(a: readonly number[], beta: number): number[] {
  const mean = a.reduce((s, x) => s + x, 0) / a.length;
  return a.map((x) => ((x + 1) / (mean + 1)) ** beta);
}
