/**
 * Janela adaptativa via rolling window cross-validation.
 *
 * CORREÇÃO J6: Verossimilhança Bernoulli correta sobre TODAS as N dezenas.
 * - Suavização Beta: (freq + α) / (T + 2α) com α = 0.5 (Jeffreys prior)
 * - Log-loss Bernoulli sobre TODAS as N dezenas (não amostragem)
 * - Compara com baseline uniforme; reporta incerteza
 */

import type { ModalidadeRegras } from '../rules';
import { frequenciaDezenas } from '../stats';

export function encontrarJanelaOtima(concursos: number[][], modalidade: ModalidadeRegras): number {
  const totalConcursos = concursos.length;
  if (totalConcursos < 50) return 100; // Histórico insuficiente

  // Candidatos de janela: de 20 a min(500, total-10), passo adaptativo
  const maxJanela = Math.min(500, totalConcursos - 10);
  const candidatos: number[] = [];
  for (let w = 20; w <= maxJanela; w += w < 100 ? 10 : w < 200 ? 25 : 50) {
    candidatos.push(w);
  }
  candidatos.push(50, 100, 200, 300);
  const janelasTestadas = [...new Set(candidatos)]
    .filter((w) => w <= maxJanela)
    .sort((a, b) => a - b);

  let melhorJanela = 100;
  let melhorLogLikelihood = Number.NEGATIVE_INFINITY;

  // Rolling window cross-validation: usar últimos 20% como teste (mín 10, máx 30)
  const nTeste = Math.min(30, Math.max(10, Math.floor(totalConcursos * 0.2)));
  const inicioTeste = totalConcursos - nTeste;

  // Baseline: log-likelihood uniforme (referência)
  const llUniforme =
    modalidade.dezenasSorteadas * Math.log(modalidade.dezenasSorteadas / modalidade.universo) +
    (modalidade.universo - modalidade.dezenasSorteadas) *
      Math.log(1 - modalidade.dezenasSorteadas / modalidade.universo);

  for (const janela of janelasTestadas) {
    if (janela >= inicioTeste) continue;

    let logLikelihoodTotal = 0;
    let nPredicoes = 0;

    // Leave-one-out nos últimos nTeste concursos
    for (let i = inicioTeste; i < totalConcursos; i++) {
      const concursoAtual = concursos[i];
      if (!concursoAtual) continue;
      const historicoTreino = concursos.slice(Math.max(0, i - janela), i);

      if (historicoTreino.length < 10) continue;

      const freqTreino = frequenciaDezenas(historicoTreino);
      const totalSorteios = historicoTreino.length;
      const universo = modalidade.universo;
      const k = modalidade.dezenasSorteadas;
      const pUniforme = k / universo;

      // Suavização Beta (Jeffreys prior: α = 0.5)
      // p_hat = (freq + 0.5) / (T + 1)
      const alpha = 0.5;
      const denom = totalSorteios + 1; // T + 2*α

      // Log-loss Bernoulli sobre TODAS as N dezenas
      let llConcurso = 0;

      // Todas as dezenas do universo
      const minUniv = modalidade.id === 'lotomania' ? 0 : 1;
      for (let d = minUniv; d < minUniv + universo; d++) {
        const freq = freqTreino[d] ?? 0;
        const p = Math.max(1e-10, Math.min(1 - 1e-10, (freq + alpha) / denom));
        const y = concursoAtual.includes(d) ? 1 : 0;
        // Log-loss Bernoulli: y*log(p) + (1-y)*log(1-p)
        llConcurso += y * Math.log(p) + (1 - y) * Math.log(1 - p);
      }

      logLikelihoodTotal += llConcurso;
      nPredicoes++;
    }

    if (nPredicoes > 0) {
      const mediaLL = logLikelihoodTotal / nPredicoes;

      // Comparar com baseline uniforme
      const deltaLL = mediaLL - llUniforme;

      if (deltaLL > melhorLogLikelihood) {
        melhorLogLikelihood = deltaLL;
        melhorJanela = janela;
      }
    }
  }

  // Log para debug (apenas em desenvolvimento)
  if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production') {
    console.log(
      `[adaptiveWindow] Modalidade: ${modalidade.id}, Janela ótima: ${melhorJanela} (ΔLL vs uniforme: ${melhorLogLikelihood.toFixed(6)})`,
    );
  }

  return melhorJanela;
}
