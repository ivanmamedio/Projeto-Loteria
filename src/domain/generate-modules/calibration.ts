/**
 * Calibração opcional de probabilidades (leave-one-out cross-validation).
 *
 * CORREÇÃO J6: Log-loss Bernoulli sobre TODAS as N dezenas com suavização Beta.
 * Compara com baseline uniforme.
 */

import type { ModalidadeRegras } from '../rules';
import { frequenciaDezenas } from '../stats';
import type { CalibrationResult } from '../validation';
import { calibrationTest } from '../validation';

export function runCalibration(
  windowed: number[][],
  modalidade: ModalidadeRegras,
  games: { dezenas: number[] }[],
): CalibrationResult | undefined {
  if (windowed.length === 0 || games.length === 0) return undefined;

  const predicoes: number[] = [];
  const observacoes: number[] = [];

  // Leave-one-out cross-validation no histórico disponível
  for (let i = Math.max(0, windowed.length - 20); i < windowed.length; i++) {
    const concursoAtual = windowed[i];
    if (!concursoAtual) continue;
    const historicoTreino = windowed.slice(0, i);

    if (historicoTreino.length < 10) continue;

    const freqTreino = frequenciaDezenas(historicoTreino);
    const totalSorteios = historicoTreino.length;
    const universo = modalidade.universo;

    // Suavização Beta (Jeffreys prior: α = 0.5)
    const alpha = 0.5;
    const denom = totalSorteios + 1; // T + 2*α

    // Todas as dezenas do universo
    const minUniv = modalidade.id === 'lotomania' ? 0 : 1;
    for (let d = minUniv; d < minUniv + universo; d++) {
      const freq = freqTreino[d] ?? 0;
      const p = Math.max(1e-10, Math.min(1 - 1e-10, (freq + alpha) / denom));
      const y = concursoAtual.includes(d) ? 1 : 0;

      predicoes.push(p);
      observacoes.push(y);
    }
  }

  if (predicoes.length === 0) return undefined;

  // Calcular métricas: Brier Score, ECE, Log-loss vs uniforme
  let brierScore = 0;
  let logLoss = 0;
  let logLossUniforme = 0;
  const pUniforme = modalidade.dezenasSorteadas / modalidade.universo;

  for (let i = 0; i < predicoes.length; i++) {
    const p = predicoes[i]!;
    const y = observacoes[i]!;
    brierScore += (p - y) ** 2;
    logLoss += y * Math.log(p) + (1 - y) * Math.log(1 - p);
    logLossUniforme += y * Math.log(pUniforme) + (1 - y) * Math.log(1 - pUniforme);
  }

  brierScore /= predicoes.length;
  const logLossMedio = logLoss / predicoes.length;
  const logLossUniformeMedio = logLossUniforme / predicoes.length;

  // ECE calculado corretamente via calibrationTest (bins de probabilidade, confiança média vs frequência observada)
  const eceResult = calibrationTest(predicoes, observacoes);

  return {
    bins: eceResult.bins,
    resultados: eceResult.resultados,
    brierScore,
    ece: eceResult.ece,
    interpretacao:
      logLossMedio < logLossUniformeMedio ? 'melhor-que-uniforme' : 'pior-que-uniforme',
  };
}
