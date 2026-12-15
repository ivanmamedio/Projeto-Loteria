/**
 * Backtest walk-forward para validação científica do gerador.
 *
 * Para cada concurso t (a partir de um deslocamento), usa histórico até t-1,
 * gera um jogo com o pipeline atual (generateGames) e compara com o sorteio
 * real de t. Não altera a geração — apenas mede honestamente se alguma
 * estratégia bate o baseline uniforme (em loteria i.i.d. honesta, não deve).
 *
 * CORREÇÕES J8:
 * - nTestes padrão = 2000 (poder estatístico)
 * - Teste z na média de acertos (não χ² com esperado floor 0.5)
 * - Contagem correta: nExecutados vs nTestes
 * - Falhas de geração contadas separadamente
 * - Lotomania: tamanhoAposta = 50 (não 20)
 * - mediaAcertosEsperada correta para qualquer tamanho de aposta
 */
import { generateGames, parseRequest } from './generate';
import { mulberry32 } from './rng';
import { modalidadePorId } from './rules';
import {
  distribuicaoAcertos,
  mediaSomaTeorica,
  pValorChiQuadradoExato,
  varianciaAcertos,
} from './stats';
import type { ModalidadeId } from './types';

export interface BacktestResult {
  modalidade: ModalidadeId;
  universo: number;
  k: number; // dezenas sorteadas
  tamanhoAposta: number; // dezenas por jogo (ex: 6, 7, 8... ou 50 na Lotomania)
  nTestes: number; // solicitado
  nExecutados: number; // efetivamente executados (pode ser < nTestes se histórico curto)
  nFalhas: number; // falhas de geração
  acertosObservados: Record<number, number>;
  acertosEsperados: Record<number, number>;
  // Teste z na média de acertos (poderoso, não precisa agrupar categorias)
  testeMedia: {
    z: number;
    pValor: number;
    mediaObs: number;
    mediaEsp: number;
    desvioEsp: number;
  };
  // χ² de aderência (agrupando caudas até esperado >= 5)
  quiQuadrado: { chi2: number; graus: number; pValor: number };
  mediaAcertosObservada: number;
  mediaAcertosEsperada: number;
  estrategiaUsada: string;
  janela: number;
  taxaAceitacaoMedia: number;
}

export function backtestWalkForward(
  historico: number[][],
  modalidadeId: ModalidadeId,
  janela = 100,
  nTestes = 2000, // J8: poder estatístico adequado
  estrategia: string[] = ['E1', 'E3', 'E4'],
  seed = 42,
): BacktestResult {
  const modalidade = modalidadePorId(modalidadeId);
  const universo = modalidade.universo;
  const k = modalidade.dezenasSorteadas;
  // J8: Lotomania aposta real é 50, não 20 (k)
  const tamanhoAposta = modalidade.id === 'lotomania' ? modalidade.minDezenas : k;
  const N = historico.length;

  if (N < janela + 2) {
    throw new Error(`Histórico insuficiente: ${N} concursos, necessário ${janela + 2}.`);
  }

  const acertosObs: Record<number, number> = {};
  for (let j = 0; j <= Math.min(tamanhoAposta, k); j++) acertosObs[j] = 0;

  let taxaAceitacaoSoma = 0;
  let taxaAceitacaoCont = 0;
  let mediaAcertosObs = 0;
  let nFalhas = 0;
  let nExecutados = 0;

  const inicio = Math.max(janela, N - nTestes);
  const nExecutadosPlanejados = N - inicio;

  for (let t = inicio; t < N; t++) {
    const histAte = historico.slice(Math.max(0, t - janela), t);
    const alvo = historico[t] ?? [];
    const alvoSet = new Set(alvo);

    const minU = modalidade.id === 'lotomania' ? 0 : 1;
    const dezenasValidas: number[] = [];
    for (let d = minU; d < minU + universo; d++) dezenasValidas.push(d);

    const semente = seed + (t - inicio);
    const request = parseRequest({
      modalidade: modalidadeId,
      dezenasMarcadas: dezenasValidas,
      tamanhoAposta,
      opcoes: {
        estrategia,
        janela,
        concursos: histAte,
        filtros: true,
        diversificar: true,
        evitaCalendario: false,
      },
    });

    try {
      const resultado = generateGames(request, 1, mulberry32(semente)) as unknown as {
        games: { dezenas: number[] }[];
        meta: { taxaAceitacao: number };
      };
      const jogo = resultado.games[0]?.dezenas ?? [];
      let acertos = 0;
      for (const d of jogo) if (alvoSet.has(d)) acertos++;
      acertosObs[acertos] = (acertosObs[acertos] ?? 0) + 1;
      mediaAcertosObs += acertos;
      taxaAceitacaoSoma += resultado.meta?.taxaAceitacao ?? 1;
      taxaAceitacaoCont++;
      nExecutados++;
    } catch {
      nFalhas++;
      // Falhas NÃO contam como "0 acertos" - contadas separadamente
    }
  }

  // Distribuição teórica de acertos (hipergeométrica) para aposta real
  const distTeorica = distribuicaoAcertos(universo, k, tamanhoAposta);
  const acertosEsp: Record<number, number> = {};
  for (const { acertos, probabilidade } of distTeorica) {
    acertosEsp[acertos] = Math.round(probabilidade * nExecutados * 100) / 100;
  }

  // ─── Teste Z na média de acertos (poderoso, não infla χ²) ───
  // Média teórica: E[X] = n * k / N  (n = tamanhoAposta, k = sorteados, N = universo)
  const mediaEsp = (tamanhoAposta * k) / universo;
  // Variância hipergeométrica: n * (K/N) * (1 - K/N) * (N - n) / (N - 1)
  const p = k / universo;
  const varianciaEsp = (tamanhoAposta * p * (1 - p) * (universo - tamanhoAposta)) / (universo - 1);
  const desvioEsp = Math.sqrt(varianciaEsp / nExecutados); // erro padrão da média
  const mediaObs = nExecutados > 0 ? mediaAcertosObs / nExecutados : 0;
  const z = desvioEsp > 0 ? (mediaObs - mediaEsp) / desvioEsp : 0;
  // p-valor bilateral: P(|Z| > |z|)
  const pValorZ = 2 * (1 - normalCdf(Math.abs(z)));

  // ─── χ² de aderência (agrupando caudas até esperado >= 5) ───
  // Agrupar categorias com esperado < 5
  const maxAcertos = Math.min(tamanhoAposta, k);
  let chi2 = 0;
  let graus = 0;
  let obsAgrupado = 0;
  let espAgrupado = 0;

  for (let j = 0; j <= maxAcertos; j++) {
    const obs = acertosObs[j] ?? 0;
    const esp = acertosEsp[j] ?? 0;
    obsAgrupado += obs;
    espAgrupado += esp;

    if (espAgrupado >= 5 || j === maxAcertos) {
      if (espAgrupado > 0) {
        chi2 += (obsAgrupado - espAgrupado) ** 2 / espAgrupado;
        graus++;
      }
      obsAgrupado = 0;
      espAgrupado = 0;
    }
  }
  graus = Math.max(1, graus - 1);
  const pValorChi2 = pValorChiQuadradoExato(chi2, graus);

  return {
    modalidade: modalidadeId,
    universo,
    k,
    tamanhoAposta,
    nTestes,
    nExecutados,
    nFalhas,
    acertosObservados: acertosObs,
    acertosEsperados: acertosEsp,
    testeMedia: {
      z,
      pValor: pValorZ,
      mediaObs,
      mediaEsp,
      desvioEsp,
    },
    quiQuadrado: { chi2, graus, pValor: pValorChi2 },
    mediaAcertosObservada: mediaObs,
    mediaAcertosEsperada: mediaEsp,
    estrategiaUsada: estrategia.join(','),
    janela,
    taxaAceitacaoMedia: taxaAceitacaoCont > 0 ? taxaAceitacaoSoma / taxaAceitacaoCont : 0,
  };
}

// CDF normal padrão Φ(z) - aproximação de Abramowitz & Stegun (erro < 7.5e-8)
function normalCdf(z: number): number {
  if (z < -8) return 0;
  if (z > 8) return 1;
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const poly =
    ((((1.330274429 * t - 1.821255978) * t + 1.781477937) * t - 0.356563782) * t + 0.31938153) * t;
  const cdf = 1 - (poly * Math.exp((-z * z) / 2)) / Math.sqrt(2 * Math.PI);
  return z >= 0 ? cdf : 1 - cdf;
}
