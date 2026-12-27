/**
 * Cálculo de pesos para as dezenas (E1, E2, patterns opt-in).
 *
 * patternWeights (Fibonacci, co-ocorrência, energia, Markov, quantum walk, etc.)
 * NÃO é aplicado automaticamente em E1/E2. Deve ser ativado explicitamente via
 * flag 'padroes'/'patterns'/'patternWeights'/'p' nas opções.
 */

import { patternWeights } from '../patterns';
import type { ModalidadeRegras } from '../rules';
import { atrasoAcumulado, frequenciaDezenas } from '../stats';
import { atrasoWeights, frequencyWeights } from '../weights';

export interface WeightCalculationResult {
  weights: number[];
  freqRec: Record<number, number>;
  atrasoDe: (d: number) => number;
}

/**
 * Retorna todas as dezenas do universo da modalidade.
 * Lotomania: 0..99 (início 0). Demais: 1..universo (início 1).
 */
export function universoCompleto(modalidade: ModalidadeRegras): number[] {
  const inicio = modalidade.id === 'lotomania' ? 0 : 1;
  return Array.from({ length: modalidade.universo }, (_, i) => inicio + i);
}

/**
 * Shrinkage (J6): encolhe frequências observadas em direção à média teórica
 * quando o histórico não se distingue do acaso (teste χ² de uniformidade).
 *
 * - chi2 < df  → lambda = 0 → todas as frequências viram mu (E1 uniforme, "resposta honesta")
 * - chi2 >> df → lambda → 1 → frequências quase inalteradas (sinal real)
 *
 * @param f - frequências observadas na janela (uma entrada por dezena do universo)
 * @param universo - tamanho do universo (U)
 * @param totalConcursos - número de concursos na janela (T)
 * @param dezenasPorSorteio - dezenas sorteadas por concurso (k)
 * @returns frequências ajustadas (fAdj) para usar no cálculo de pesos
 */
export function aplicarShrinkage(
  f: readonly number[],
  universo: number,
  totalConcursos: number,
  dezenasPorSorteio: number,
): number[] {
  const mu = (totalConcursos * dezenasPorSorteio) / universo;
  const df = universo - 1;
  let chi2 = 0;
  for (const fi of f) {
    const diff = fi - mu;
    chi2 += (diff * diff) / mu;
  }
  const lambda = Math.max(0, 1 - df / chi2);
  return f.map((x) => mu + lambda * (x - mu));
}

export function calculateWeights(
  dezenasValidas: number[],
  modalidade: ModalidadeRegras,
  windowed: number[][],
  opcoes: Record<string, unknown>,
  usarE0: boolean,
  usarE1: boolean,
  usarE2: boolean,
  beta: number,
  usarPadroes = false,
): WeightCalculationResult {
  const freqRec = windowed.length > 0 ? frequenciaDezenas(windowed) : {};
  const atrasoDe = (d: number) => (windowed.length > 0 ? atrasoAcumulado(windowed, d) : 0);

  // AUD-01: Calcular shrinkage sobre o UNIVERSO COMPLETO, depois selecionar
  // os pesos das dezenas elegíveis. Nunca calcular estatística de uniformidade
  // sobre um subconjunto de dezenas marcadas pelo usuário.
  const universo = universoCompleto(modalidade);
  const freqGlobalArr = universo.map((d) => freqRec[d] ?? 0);

  const freqAjustadaGlobal =
    windowed.length > 0
      ? aplicarShrinkage(
          freqGlobalArr,
          modalidade.universo,
          windowed.length,
          modalidade.dezenasSorteadas,
        )
      : freqGlobalArr;

  const frequenciasPorDezena = new Map(universo.map((d, i) => [d, freqAjustadaGlobal[i] ?? 0]));

  const freqArr = dezenasValidas.map((d) => frequenciasPorDezena.get(d) ?? 0);
  const atrasoArr = dezenasValidas.map((d) => atrasoDe(d));

  const freqOverride = opcoes?.frequencias ?? opcoes?.frequencies ?? opcoes?.freq ?? opcoes?.f;
  const atrasoOverride = opcoes?.atrasos ?? opcoes?.delays ?? opcoes?.atraso ?? opcoes?.a;
  const pesosOverride = opcoes?.pesos ?? opcoes?.weights ?? opcoes?.w;

  const toNumberArray = (v: unknown, byDezena: boolean): number[] => {
    if (Array.isArray(v)) {
      if (v.length === dezenasValidas.length) return v.map((x) => Number(x));
      if (byDezena) return dezenasValidas.map((d) => Number((v as unknown[])[d] ?? 0));
      return dezenasValidas.map((_, i) => Number((v as unknown[])[i] ?? 0));
    }
    if (v && typeof v === 'object') {
      const obj = v as Record<string, unknown>;
      return dezenasValidas.map((d) => Number(obj[d] ?? obj[String(d)] ?? 0));
    }
    return dezenasValidas.map(() => 0);
  };

  if (freqOverride !== undefined) {
    const arr = toNumberArray(freqOverride, true);
    for (let i = 0; i < dezenasValidas.length; i++) {
      freqArr[i] = arr[i] ?? 0;
    }
  }
  if (atrasoOverride !== undefined) {
    const arr = toNumberArray(atrasoOverride, true);
    for (let i = 0; i < dezenasValidas.length; i++) {
      atrasoArr[i] = arr[i] ?? 0;
    }
  }

  let weights = dezenasValidas.map(() => 1);
  if (pesosOverride !== undefined) {
    const arr = toNumberArray(pesosOverride, false);
    // AUD-07: validar pesos manuais antes de qualquer uso
    for (let i = 0; i < dezenasValidas.length; i++) {
      const p = arr[i];
      if (!Number.isFinite(p) || p < 0) {
        throw new Error(
          `Peso manual inválido para dezena ${dezenasValidas[i]}: ${p}. Pesos devem ser finitos e não negativos.`,
        );
      }
    }
    weights = dezenasValidas.map((_, i) => arr[i] ?? 1);
  }

  if (usarE1) {
    // Usar média teórica sobre todo o universo para evitar viés
    let freqParaPesos = freqArr;
    if (windowed.length > 0) {
      // Shrinkage (J6): puxa frequências observadas em direção à esperada
      // quando o histórico não se distingue do acaso. lambda≈0 → E1 uniforme.
      freqParaPesos = aplicarShrinkage(
        freqArr,
        modalidade.universo,
        windowed.length,
        modalidade.dezenasSorteadas,
      );
    }
    const w = frequencyWeights(
      freqParaPesos,
      beta,
      modalidade.universo,
      windowed.length,
      modalidade.dezenasSorteadas,
    );
    weights = weights.map((x, i) => x * (w[i] ?? 1));
  }
  if (usarE2) {
    const w = atrasoWeights(atrasoArr, beta);
    weights = weights.map((x, i) => x * (w[i] ?? 1));
  }
  // AUD-07: E0 (uniforme) não pode ser combinado com E1 (frequência) ou E2 (atraso).
  // São semanticamente contraditórios: E0 diz "todas iguais", E1/E2 dizem "priorize algumas".
  if (usarE0 && (usarE1 || usarE2)) {
    throw new Error(
      'Configuração contraditória: E0 (uniforme) não pode ser combinado com E1 (frequência) ou E2 (atraso). Escolha uma estratégia por vez.',
    );
  }
  if (!usarE1 && !usarE2 && usarE0) {
    weights = dezenasValidas.map(() => 1);
  }

  // Análise de padrões (aplicada APENAS quando flag 'padroes'/'patterns' é explicitamente true)
  // NÃO é aplicado automaticamente em E1/E2 — apenas quando usuário opta por isso
  if (usarPadroes && windowed.length > 0 && !usarE0) {
    const fibIntensidade = opcoes?.fibonacciIntensidade
      ? typeof opcoes.fibonacciIntensidade === 'number'
        ? opcoes.fibonacciIntensidade
        : Number(opcoes.fibonacciIntensidade)
      : beta;
    const pw = patternWeights({
      historico: windowed,
      universo: modalidade.universo,
      dezenasValidas,
      k: modalidade.dezenasSorteadas,
      fibonacciIntensidade: fibIntensidade,
    });
    weights = weights.map((x, i) => x * (pw[i] ?? 1));
  }

  // Teto na razão entre pesos (J6): impede amplificação extrema de ruído
  // (ex: 7× / 0×). R = 2 mantém o viés moderado.
  const R = 2;
  for (let i = 0; i < weights.length; i++) {
    weights[i] = Math.min(Math.max(weights[i] ?? 1, 1 / R), R);
  }

  // GEN-04: Validar pesos antes da amostragem
  // - pesos devem ser finitos e não negativos
  // - pelo menos `modalidade.dezenasSorteadas` pesos devem ser estritamente positivos
  const pesosInvalidos = weights.filter((w) => !Number.isFinite(w) || w < 0);
  if (pesosInvalidos.length > 0) {
    throw new Error(
      `Pesos inválidos detectados: ${pesosInvalidos.length} peso(s) não finitos ou negativos`,
    );
  }

  const pesosPositivos = weights.filter((w) => w > 0).length;
  if (pesosPositivos < modalidade.dezenasSorteadas) {
    throw new Error(
      `Apenas ${pesosPositivos} dezenas com peso positivo, mínimo necessário: ${modalidade.dezenasSorteadas}`,
    );
  }

  return { weights, freqRec, atrasoDe };
}
