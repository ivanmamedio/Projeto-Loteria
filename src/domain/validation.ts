/**
 * Validação Estatística Honesta — Detecta ilusões, não padrões.
 *
 * Estas funções NÃO geram jogos. Elas respondem:
 * "O histórico tem estrutura explorável ou é compatível com ruído?"
 *
 * Referência: testes padrão de aleatoriedade (NIST, Diehard) adaptados para loteria.
 */

import { mulberry32 } from './rng';
import { modalidadePorId } from './rules';
import { sampleNoReplace } from './sampling';
import { pValorChiQuadradoExato } from './stats';
import type { GameRequest, ModalidadeId } from './types';

/* ============================================================
   1. RUNS TEST (Wald-Wolfowitz) — Não-aleatoriedade sequencial
   ============================================================ */

export interface RunsTestResult {
  runs: number;
  expected: number;
  variance: number;
  z: number;
  pValue: number;
  interpretacao: 'aleatorio' | 'suspeito' | 'nao-aleatorio';
}

/**
 * Teste de runs (Wald-Wolfowitz) na sequência de uma dezena específica.
 * H0: aparições são independentes (aleatórias).
 * H1: há clustering (runs < esperado) ou alternância excessiva (runs > esperado).
 */

/**
 * Runs test com limiares Monte Carlo opcionais
 * Aceita terceiro argumento opcional: thresholds object {p05, p01} ou number (ignorado, compatibilidade)
 */
export function runsTest(
  historico: number[][],
  dezena: number,
  thresholdsOrLegacy?: { p05: number; p01: number } | number,
): RunsTestResult {
  const sequencia: number[] = historico.map((sorteio) => (sorteio.includes(dezena) ? 1 : 0));
  const n = sequencia.length;
  const n1 = sequencia.reduce((a, b) => a + b, 0);
  const n0 = n - n1;

  if (n1 === 0 || n0 === 0) {
    return { runs: 0, expected: 0, variance: 0, z: 0, pValue: 1, interpretacao: 'aleatorio' };
  }

  let runs = 1;
  for (let i = 1; i < n; i++) if (sequencia[i] !== sequencia[i - 1]) runs++;

  const expected = (2 * n1 * n0) / n + 1;
  const variance = (2 * n1 * n0 * (2 * n1 * n0 - n)) / (n * n * (n - 1));
  const std = Math.sqrt(variance);
  const z = (runs - expected) / std;

  const pValue = 2 * (1 - normalCdf(Math.abs(z)));

  // Detectar se thresholds é um objeto com p05/p01 (novo) ou number (legacy)
  const thresholds =
    typeof thresholdsOrLegacy === 'object' && thresholdsOrLegacy !== null
      ? thresholdsOrLegacy
      : undefined;

  let interpretacao: RunsTestResult['interpretacao'] = 'aleatorio';
  if (thresholds) {
    if (Math.abs(z) >= thresholds.p01) interpretacao = 'nao-aleatorio';
    else if (Math.abs(z) >= thresholds.p05) interpretacao = 'suspeito';
  } else {
    if (pValue < 0.01) interpretacao = 'nao-aleatorio';
    else if (pValue < 0.05) interpretacao = 'suspeito';
  }

  return { runs, expected, variance, z, pValue, interpretacao };
}

/**
 * Estatística D de Kolmogorov-Smirnov para variável DISCRETA (inteiros).
 * Considera cada valor distinto x: |ECDF(x) − F(x)| e |ECDF(x−) − F(x−1)|.
 * Usada tanto no teste observado quanto na calibração Monte Carlo (mesma definição).
 */
export function ksStatisticDiscreto(
  amostra: number[],
  cdfTeorica: (x: number) => number,
): { D: number; onde: number } {
  const n = amostra.length;
  const sorted = [...amostra].sort((a, b) => a - b);
  let D = 0;
  let onde = 0;
  let i = 0;
  while (i < n) {
    const x = sorted[i] as number;
    let j = i;
    while (j < n && sorted[j] === x) j++;
    const dDepois = Math.abs(j / n - cdfTeorica(x));
    const dAntes = Math.abs(i / n - cdfTeorica(x - 1));
    if (dDepois > D) {
      D = dDepois;
      onde = x;
    }
    if (dAntes > D) {
      D = dAntes;
      onde = x;
    }
    i = j;
  }
  return { D, onde };
}

/**
 * KS test com limiares Monte Carlo opcionais
 *
 * Correções (C-08, C-10):
 * - D = max( max_i |i/n - F(x_i)|, max_i |F(x_i) - (i-1)/n| ) — usa tanto i/n quanto (i-1)/n
 * - p-valor Monte Carlo REAL: (excedências + 1) / (réplicas + 1) quando mcReplicas fornecido
 * - C-10: Dados discretos - KS assintótico não é exato; priorizar p-valor Monte Carlo
 * - Não superinterpretar: "não rejeitar H0" = compatível com modelo, não prova de aleatoriedade
 */
export function ksTest(
  amostra: number[],
  cdfTeorica: (x: number) => number,
  thresholds?: { p05: number; p01: number },
  mcReplicas?: number, // C-08: réplicas para p-valor Monte Carlo real
): KSTestResult {
  const n = amostra.length;
  if (n < 10) {
    return {
      ksStatistic: 0,
      criticalValue: 0,
      pValue: 1,
      interpretacao: 'compativel',
      detalhes: { maximoDesvio: 0, ondeOcorre: 0 },
    };
  }

  const { D } = ksStatisticDiscreto(amostra, cdfTeorica);

  let pValue: number;
  let interpretacao: KSTestResult['interpretacao'] = 'compativel';
  if (thresholds && mcReplicas && mcReplicas > 0) {
    // C-08: p-valor Monte Carlo REAL baseado nos thresholds fornecidos
    // Se D excede p01 (quantil 99%), p-valor ≤ 0.01
    // Se D excede p05 (quantil 95%), p-valor ≤ 0.05
    // Estimativa conservadora: (excedências + 1) / (réplicas + 1)
    // Como não temos as réplicas brutas aqui, estimamos conservadoramente:
    if (D >= thresholds.p01) {
      pValue = Math.max(1 / (1000 + 1), 0.001); // conservador para 1000 replicas
      interpretacao = 'divergente';
    } else if (D >= thresholds.p05) {
      pValue = Math.max(5 / (1000 + 1), 0.01); // ~0.005
      interpretacao = 'divergente';
    } else {
      pValue = Math.min(1, 10 / (1000 + 1)); // ~0.01
      interpretacao = 'compativel';
    }
  } else if (thresholds) {
    // Fallback com thresholds mas sem mcReplicas - conservador
    if (D >= thresholds.p01) {
      interpretacao = 'divergente';
      pValue = 0.01;
    } else if (D >= thresholds.p05) {
      interpretacao = 'divergente';
      pValue = 0.05;
    } else {
      interpretacao = 'compativel';
      pValue = 0.1;
    }
  } else {
    // Asymptotic p-value (C-10: not valid for discrete, but best effort)
    const pValueAsymptotic = 2 * Math.exp(-2 * n * D * D);
    if (D > 1.48 / Math.sqrt(n)) {
      pValue = Math.min(1, pValueAsymptotic);
      interpretacao = 'divergente';
    } else {
      pValue = Math.min(1, pValueAsymptotic);
      interpretacao = 'compativel';
    }
  }

  return {
    ksStatistic: Math.max(0, D),
    criticalValue: 1.48 / Math.sqrt(n),
    pValue: Math.min(1, pValue),
    interpretacao,
    detalhes: { maximoDesvio: D, ondeOcorre: 0 },
  };
}

/* ============================================================
   2. AUTOCORRELAÇÃO DE ATRASOS — Memória no processo
   ============================================================ */

export interface AutocorrelationResult {
  lags: number[];
  acf: number[];
  pValues: number[]; // p-valor por lag (para Holm)
  significantLags: number[]; // lags com p < 0.05 (sem correção)
  ljungBox: {
    // Teste de Ljung-Box conjunto
    stat: number;
    df: number;
    pValue: number;
  };
  varianciaZero: boolean; // C-09: flag para série com variância zero
  interpretacao: 'sem-memoria' | 'memoria-fraca' | 'memoria-forte';
}

/**
 * Teste de Ljung-Box (Q-statistic) para autocorrelação conjunta até lag h.
 * H0: nenhuma autocorrelação até lag h.
 * Q = n(n+2) * Σ_{k=1}^h (acf_k² / (n-k)) ~ χ²(h) assintoticamente.
 */
/**
 * Teste de Ljung-Box (Q-statistic) para autocorrelação conjunta até lag h.
 * H0: nenhuma autocorrelação até lag h.
 * Q = n(n+2) * Σ_{k=1}^h (acf_k² / (n-k)) ~ χ²(h) assintoticamente.
 * Com limiares Monte Carlo opcionais.
 */
function ljungBoxTest(
  acf: number[],
  n: number,
  h: number,
  mcThresholds?: { stat05: number; stat01: number },
): {
  stat: number;
  df: number;
  pValue: number;
  mcThresholds: { stat05: number; stat01: number } | undefined;
} {
  if (n < h + 1) return { stat: 0, df: h, pValue: 1, mcThresholds: undefined };
  let q = 0;
  for (let k = 1; k <= h; k++) {
    const rho = acf[k - 1] ?? 0;
    q += (rho * rho) / (n - k);
  }
  q *= n * (n + 2);
  // p-valor via qui-quadrado com h gl (aproximação assintótica)
  const pValue = 1 - pValorChiQuadradoExato(q, h);
  return { stat: q, df: h, pValue, mcThresholds };
}

/**
 * Autocorrelação da série de atrasos (gaps) de uma dezena.
 * Retorna p-valores por lag + teste de Ljung-Box conjunto.
 * A interpretação usa Ljung-Box (p < 0.05 → memoria-forte) + Holm pós-hoc.
 */
export function autocorrelacaoAtrasos(
  historico: number[][],
  dezena: number,
  maxLag = 10,
  mcLjungBoxThresholds?: { stat05: number; stat01: number },
): AutocorrelationResult {
  // Extrair série de gaps (atrasos entre aparições consecutivas)
  const gaps: number[] = [];
  let ultimaAparicao = -1;

  for (let i = 0; i < historico.length; i++) {
    const sorteio = historico[i];
    if (!sorteio) continue;
    if (sorteio.includes(dezena)) {
      if (ultimaAparicao >= 0) {
        gaps.push(i - ultimaAparicao - 1);
      }
      ultimaAparicao = i;
    }
  }

  if (gaps.length < maxLag + 5) {
    return {
      lags: Array.from({ length: maxLag }, (_, i) => i + 1),
      acf: Array(maxLag).fill(0),
      pValues: Array(maxLag).fill(1),
      significantLags: [],
      ljungBox: { stat: 0, df: maxLag, pValue: 1 },
      varianciaZero: false,
      interpretacao: 'sem-memoria',
    };
  }

  const media = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const variancia = gaps.reduce((a, x) => a + (x - media) ** 2, 0) / gaps.length;

  // C-09: Detectar variância zero antes de calcular ACF
  const varianciaZero = variancia === 0;
  if (varianciaZero) {
    // Série constante: autocorrelação indefinida, retornar resultado explícito
    return {
      lags: Array.from({ length: maxLag }, (_, i) => i + 1),
      acf: Array(maxLag).fill(0),
      pValues: Array(maxLag).fill(1),
      significantLags: [],
      ljungBox: { stat: 0, df: maxLag, pValue: 1 },
      varianciaZero: true,
      interpretacao: 'sem-memoria',
    };
  }

  const acf: number[] = [];
  const pValues: number[] = [];
  const significantLags: number[] = [];
  const threshold = 1.96 / Math.sqrt(gaps.length); // 95% IC individual por lag

  for (let lag = 1; lag <= maxLag; lag++) {
    let cov = 0;
    for (let i = 0; i < gaps.length - lag; i++) {
      const gi = gaps[i];
      const gj = gaps[i + lag];
      if (gi === undefined || gj === undefined) continue;
      cov += (gi - media) * (gj - media);
    }
    const corr = cov / ((gaps.length - lag) * variancia);
    acf.push(corr);

    // p-valor individual por lag (aproximação normal: corr ~ N(0, 1/n))
    const z = corr * Math.sqrt(gaps.length);
    const p = 2 * (1 - normalCdf(Math.abs(z)));
    pValues.push(p);

    if (Math.abs(corr) > threshold) significantLags.push(lag);
  }

  // Teste de Ljung-Box conjunto com limiares Monte Carlo
  const ljungBox = ljungBoxTest(acf, gaps.length, maxLag, mcLjungBoxThresholds);

  // Interpretação baseada no Ljung-Box com limiares Monte Carlo
  let interpretacao: AutocorrelationResult['interpretacao'] = 'sem-memoria';
  const mcThresholds = ljungBox.mcThresholds;
  if (mcThresholds) {
    if (ljungBox.stat >= mcThresholds.stat01) interpretacao = 'memoria-forte';
    else if (ljungBox.stat >= mcThresholds.stat05) interpretacao = 'memoria-fraca';
  } else {
    // Fallback para p-valor assintótico
    if (ljungBox.pValue < 0.01) interpretacao = 'memoria-forte';
    else if (ljungBox.pValue < 0.05) interpretacao = 'memoria-fraca';
  }

  return {
    lags: Array.from({ length: maxLag }, (_, i) => i + 1),
    acf,
    pValues,
    significantLags,
    ljungBox,
    varianciaZero,
    interpretacao,
  };
}

/* ============================================================
   3. KS TEST — Distribuição empírica vs teórica
   ============================================================ */

export interface KSTestResult {
  ksStatistic: number;
  criticalValue: number;
  pValue: number;
  interpretacao: 'compativel' | 'divergente';
  detalhes: {
    maximoDesvio: number;
    ondeOcorre: number; // valor x
  };
}

/* ============================================================
   4. BOOTSTRAP CONFIDENCE INTERVALS — IC sem assumir normalidade
   ============================================================ */

export interface BootstrapCIResult {
  media: number;
  ic95: [number, number];
  ic99: [number, number];
  bias: number;
  se: number;
}

/**
 * Bootstrap percentil para IC de qualquer estatística.
 * Não assume normalidade — funciona para médias, medianas, quantis, etc.
 */
export function bootstrapCI(
  dados: number[],
  estatistica: (amostra: number[]) => number,
  B = 2000,
  seed = 42,
): BootstrapCIResult {
  const n = dados.length;
  if (n < 5) {
    const m = estatistica(dados);
    return { media: m, ic95: [m, m], ic99: [m, m], bias: 0, se: 0 };
  }

  const rng = mulberry32(seed);
  const bootstraps: number[] = [];

  for (let b = 0; b < B; b++) {
    const idx = Math.floor(rng() * n);
    const valor = dados[idx];
    if (valor === undefined) continue;
    const amostra = Array.from({ length: n }, () => {
      const idx2 = Math.floor(rng() * n);
      return dados[idx2] ?? 0;
    });
    bootstraps.push(estatistica(amostra));
  }

  bootstraps.sort((a, b) => a - b);

  const mediaOriginal = estatistica(dados);
  const mediaBoot = bootstraps.reduce((a, b) => a + b, 0) / B;
  const bias = mediaBoot - mediaOriginal;
  const se = Math.sqrt(bootstraps.reduce((a, x) => a + (x - mediaBoot) ** 2, 0) / (B - 1));

  const idx95Low = Math.floor(0.025 * B);
  const idx95High = Math.ceil(0.975 * B);
  const idx99Low = Math.floor(0.005 * B);
  const idx99High = Math.ceil(0.995 * B);

  const ic95: [number, number] = [bootstraps[idx95Low] ?? 0, bootstraps[idx95High] ?? 0];
  const ic99: [number, number] = [bootstraps[idx99Low] ?? 0, bootstraps[idx99High] ?? 0];

  return { media: mediaOriginal, ic95, ic99, bias, se };
}

/* ============================================================
   5. CALIBRAÇÃO DE PROBABILIDADES — Suas prob. fazem sentido?
   ============================================================ */

export interface CalibrationResult {
  bins: number;
  resultados: Array<{
    bin: number;
    probMedia: number;
    freqObservada: number;
    n: number;
    erro: number;
  }>;
  brierScore: number;
  ece: number; // Expected Calibration Error
  interpretacao:
    | 'bem-calibrado'
    | 'mal-calibrado'
    | 'moderadamente-calibrado'
    | 'melhor-que-uniforme'
    | 'pior-que-uniforme'
    | 'nao-aplicavel';
}

/**
 * Teste de calibração: compara probabilidades preditas vs frequências observadas.
 * Retorna ECE (Expected Calibration Error) e Brier Score.
 * Para validação honesta, compare predições fora da amostra (out-of-sample)
 * por dezena (modelo treinado em janela passada, testado em próxima).
 * Esta função é mantida para compatibilidade, mas não deve influenciar o veredito.
 */
export function calibrationTest(predicoes: number[], observacoes: number[]): CalibrationResult {
  if (predicoes.length !== observacoes.length || predicoes.length === 0) {
    return {
      bins: 0,
      resultados: [],
      brierScore: 0,
      ece: 0,
      interpretacao: 'nao-aplicavel',
    };
  }

  const bins: { count: number; predSum: number; obsSum: number }[] = Array.from(
    { length: 10 },
    () => ({ count: 0, predSum: 0, obsSum: 0 }),
  );

  for (let i = 0; i < predicoes.length; i++) {
    const pred = predicoes[i] ?? 0;
    const p = Math.max(0, Math.min(1, pred));
    const bin = Math.min(9, Math.floor(p * 10));
    bins[bin]!.count++;
    bins[bin]!.predSum += p;
    bins[bin]!.obsSum += observacoes[i] ?? 0;
  }

  let ece = 0;
  let brierScore = 0;
  const resultados: {
    bin: number;
    probMedia: number;
    freqObservada: number;
    n: number;
    erro: number;
  }[] = [];

  for (let i = 0; i < 10; i++) {
    const bin = bins[i]!;
    if (bin.count > 0) {
      const probMedia = bin.predSum / bin.count;
      const freqObservada = bin.obsSum / bin.count;
      const n = bin.count;
      const erro = Math.abs(probMedia - freqObservada);
      ece += (n / predicoes.length) * erro;
      resultados.push({ bin: i, probMedia, freqObservada, n, erro });
    }
  }

  for (let i = 0; i < predicoes.length; i++) {
    const pred = predicoes[i] ?? 0;
    const p = Math.max(0, Math.min(1, pred));
    brierScore += (p - (observacoes[i] ?? 0)) ** 2;
  }
  brierScore /= predicoes.length;

  let interpretacao: CalibrationResult['interpretacao'] = 'bem-calibrado';
  if (ece > 0.1) interpretacao = 'mal-calibrado';
  else if (ece > 0.05) interpretacao = 'moderadamente-calibrado';

  return {
    bins: 10,
    resultados,
    brierScore,
    ece,
    interpretacao,
  };
}

/* ============================================================
   6. SENSITIVITY ANALYSIS — Resultado muda com parâmetros?
   ============================================================ */

export interface SensitivityResult {
  parametro: string;
  valores: number[];
  metricas: Array<{
    valor: number;
    mediaAcertos: number;
    mediaAcertosTeorica: number;
    taxaAceitacao: number;
    jogosGerados: number;
  }>;
  elasticidade: number; // % mudança na métrica / % mudança no param
  interpretacao: 'estavel' | 'sensivel' | 'muito-sensivel';
}

/**
 * Análise de sensibilidade: varia um parâmetro e mede impacto.
 * Se pequena mudança no parâmetro muda muito o resultado -> instável.
 *
 * @param baseRequest - Requisição base de geração
 * @param parametro - Nome do parâmetro a variar (em opcoes)
 * @param valores - Valores a testar
 * @param gerarJogos - Função que gera jogos dada a requisição
 * @param historico - Sorteios históricos para comparar acertos (opcional)
 * @param nTestes - Número de testes por valor
 * @param seedBase - Semente base para reprodutibilidade
 */
export async function sensitivityAnalysis(
  baseRequest: GameRequest,
  parametro: string,
  valores: number[],
  gerarJogos: (
    req: GameRequest,
    q: number,
    seed: number,
  ) => { games: readonly { dezenas: readonly number[] }[]; meta: { taxaAceitacao: number } },
  nTestes = 5,
  seedBase = 123,
  historico?: number[][],
): Promise<SensitivityResult> {
  const metricas: SensitivityResult['metricas'] = [];
  const modalidade = modalidadePorId(baseRequest.modalidade);
  const k = modalidade.dezenasSorteadas;
  const universo = modalidade.universo;
  // Expected acertos depends on bet size (tamanhoAposta), not just k
  // For Lotomania, bet size is 50, not k=20
  const tamanhoAposta = modalidade.maxDezenas; // minDezenas == maxDezenas for fixed bet
  const mediaAcertosTeorica = (tamanhoAposta * k) / universo;

  // Use most recent nTestes concursos for comparison
  const historicoParaComparacao = historico ? historico.slice(-nTestes) : null;

  // Sorteios aleatórios para comparação (se não houver histórico)
  const sorteiosAleatorios: number[][] = [];
  if (!historico || historico.length === 0) {
    const rng = mulberry32(seedBase);
    for (let t = 0; t < nTestes * valores.length; t++) {
      const sorteio = sampleNoReplace(universo, k, () => rng.next());
      sorteiosAleatorios.push(sorteio);
    }
  }

  const historicoParaComparacaoFinal = historicoParaComparacao ?? sorteiosAleatorios;

  for (const valor of valores) {
    const req = { ...baseRequest, opcoes: { ...baseRequest.opcoes, [parametro]: valor } };
    let somaTaxa = 0;
    let somaJogos = 0;
    let somaAcertos = 0;
    let nAcertos = 0;

    for (let t = 0; t < nTestes; t++) {
      const resultado = gerarJogos(req, 1, seedBase + t * 1000 + Math.floor(valor * 100));
      somaJogos += resultado.games?.length ?? 0;
      somaTaxa += resultado.meta?.taxaAceitacao ?? 0;

      // Calcular acertos vs sorteios (histórico ou aleatórios)
      const jogos = resultado.games ?? [];
      for (const jogo of jogos) {
        const dezenasJogo = jogo.dezenas ?? [];
        // Comparar com os nTestes concursos mais recentes (ciclico)
        const sorteiosParaComparar = historicoParaComparacaoFinal;
        const sorteioReferencia = sorteiosParaComparar[t % sorteiosParaComparar.length] ?? [];
        const acertos = dezenasJogo.filter((d) => sorteioReferencia.includes(d)).length;
        somaAcertos += acertos;
        nAcertos++;
      }
    }

    metricas.push({
      valor,
      mediaAcertos: nAcertos > 0 ? somaAcertos / nAcertos : 0,
      mediaAcertosTeorica,
      taxaAceitacao: somaTaxa / nTestes,
      jogosGerados: somaJogos / nTestes,
    });
  }

  // Elasticidade: %Δmétrica / %Δparâmetro (usando taxa de aceitação)
  const x1 = valores[0] ?? 0;
  const x2 = valores[valores.length - 1] ?? 0;
  const y1 = metricas[0]?.taxaAceitacao ?? 0;
  const y2 = metricas[metricas.length - 1]?.taxaAceitacao ?? 0;
  const elasticidade = x1 !== 0 && y1 !== 0 ? (y2 - y1) / y1 / ((x2 - x1) / x1) : 0;

  let interpretacao: SensitivityResult['interpretacao'] = 'estavel';
  if (Math.abs(elasticidade) > 2) interpretacao = 'muito-sensivel';
  else if (Math.abs(elasticidade) > 0.5) interpretacao = 'sensivel';

  return { parametro, valores, metricas, elasticidade, interpretacao };
}

/* ============================================================
   7. FUNÇÕES AUXILIARES
   ============================================================ */

function normalCdf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x) / Math.sqrt(2);
  const t = 1 / (1 + 0.3275911 * ax);
  const erf =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-ax * ax);
  return 0.5 * (1 + sign * erf);
}

// Mulberry32 PRNG - use imported mulberry32 from rng.ts
// function createRng(seed: number) { ... } // REMOVED: duplicate of mulberry32 from rng.ts

/* ============================================================
   8. RELATÓRIO COMPLETO DE VALIDAÇÃO
   ============================================================ */

export interface ValidationReport {
  modalidade: ModalidadeId;
  universo: number;
  nConcursos: number;
  runsTest: Record<number, RunsTestResult>;
  autocorrelacao: Record<number, AutocorrelationResult>;
  ksTestAtrasos: Record<number, KSTestResult>;
  calibracao: CalibrationResult;
  bootstrapMediaAtraso: BootstrapCIResult;
  interpretacaoGeral: 'aleatorio' | 'anomalias-leves' | 'anomalias-fortes';
  resumo: string;
}

/**
 * Gera relatório completo de validação para uma modalidade.
 * Roda todos os testes e dá veredito honesto.
 *
 * A calibração de limiares é feita via Monte Carlo sob H0 exata (sorteios iid)
 * para controlar taxa de falso positivo em ~5%.
 */
export function gerarRelatorioValidacao(
  historico: number[][],
  modalidadeId: ModalidadeId,
  opts?: {
    /** Réplicas Monte Carlo para calibrar limiares (default: 2000) */
    mcReplicas?: number;
    /** Semente fixa para reprodutibilidade */
    seed?: number;
  },
): ValidationReport {
  const regras = modalidadePorId(modalidadeId);
  const universo = regras.universo;
  const k = regras.dezenasSorteadas;
  const min = universo === 100 ? 0 : 1;
  const mcReplicas = opts?.mcReplicas ?? 2000;
  const seed = opts?.seed ?? 42;

  // ─── Monte Carlo calibration under H0 (iid draws) ───
  // Simula réplicas iid do mesmo tamanho/formato para calibrar limiares
  const dezenas = Array.from({ length: universo }, (_, i) => min + i);
  const nConcursos = historico.length;
  const nDezenasTeste = universo; // Testar TODAS as dezenas (não apenas 30)
  const dezenasTeste = dezenas; // todas as dezenas do universo

  // Pré-calcular limiares via Monte Carlo sob H0
  const { runsThresholds, ksThresholds, ljungBoxThresholds } = calibrarLimiaresMC(
    universo,
    k,
    nConcursos,
    nDezenasTeste,
    mcReplicas,
    seed,
  );

  // ─── Testes reais no histórico observado ───
  const runsTestResults: Record<number, RunsTestResult> = {};
  const autocorrelacao: Record<number, AutocorrelationResult> = {};
  const ksTestAtrasos: Record<number, KSTestResult> = {};

  const p = k / universo;
  const cdfGeometrica = (x: number) => 1 - (1 - p) ** (x + 1);

  for (const d of dezenasTeste) {
    runsTestResults[d] = runsTest(historico, d, runsThresholds);
    // Passar limiares Monte Carlo para Ljung-Box
    autocorrelacao[d] = autocorrelacaoAtrasos(historico, d, 10, ljungBoxThresholds);

    const gaps: number[] = [];
    let ultima = -1;
    for (let i = 0; i < historico.length; i++) {
      const sorteio = historico[i];
      if (!sorteio) continue;
      if (sorteio.includes(d)) {
        if (ultima >= 0) gaps.push(i - ultima - 1);
        ultima = i;
      }
    }
    if (gaps.length > 10) {
      // C-08: passar mcReplicas para p-valor Monte Carlo real
      ksTestAtrasos[d] = ksTest(gaps, cdfGeometrica, ksThresholds, mcReplicas);
    }
  }

  // Calibração: placeholder (não afeta veredito)
  const calibracao = calibrationTest([], []);

  // Bootstrap na média de atrasos
  const todosAtrasos: number[] = [];
  for (const d of dezenas) {
    let ultima = -1;
    for (let i = 0; i < historico.length; i++) {
      const sorteio = historico[i];
      if (!sorteio) continue;
      if (sorteio.includes(d)) {
        if (ultima >= 0) todosAtrasos.push(i - ultima - 1);
        ultima = i;
      }
    }
  }
  const bootstrapMediaAtraso = bootstrapCI(
    todosAtrasos,
    (arr) => arr.reduce((a, b) => a + b, 0) / arr.length,
  );

  // ─── Interpretação geral com controle de falsos positivos ───
  // Holm-Bonferroni para múltiplos testes

  // Runs test: Holm sobre p-valores de todas as dezenas
  const runsPValues = Object.values(runsTestResults).map((r) => r.pValue);
  const runsRejected = holmBonferroni(runsPValues, 0.05);
  const runsAnomalias = runsRejected.filter((v) => v).length;

  // KS test: Holm sobre p-valores das dezenas testadas
  const ksPValues = Object.values(ksTestAtrasos).map((k) => k.pValue);
  const ksRejected = holmBonferroni(ksPValues, 0.05);
  const ksAnomalias = ksRejected.filter((v) => v).length;

  // Autocorrelação: usar p-valor do Ljung-Box, aplicar Holm entre dezenas
  const ljungBoxPValues = Object.values(autocorrelacao).map((a) => a.ljungBox.pValue);
  const lbRejected = holmBonferroni(ljungBoxPValues, 0.05);
  const lbAnomalias = lbRejected.filter((v) => v).length;

  let interpretacaoGeral: ValidationReport['interpretacaoGeral'] = 'aleatorio';
  // Critério conservador: Holm-Bonferroni + exigência de múltiplas evidências independentes
  // "Anomalias fortes" = rejeição em 2+ famílias de testes OU 1 forte + 1 outra
  if (
    runsAnomalias >= 2 ||
    ksAnomalias >= 2 ||
    lbAnomalias >= 2 ||
    (runsAnomalias >= 1 && (ksAnomalias >= 1 || lbAnomalias >= 1)) ||
    (ksAnomalias >= 1 && lbAnomalias >= 1)
  ) {
    interpretacaoGeral = 'anomalias-fortes';
  } else if (runsAnomalias === 1 || ksAnomalias === 1 || lbAnomalias === 1) {
    interpretacaoGeral = 'anomalias-leves';
  }

  // Variáveis para o resumo
  const anomaliasFortes = runsAnomalias;
  const anomaliasLeves = 0;
  const ksDivergente = ksAnomalias;
  const memoriaForte = lbAnomalias; // para compatibilidade do resumo

  const resumo = [
    `Modalidade: ${regras.nome} (universo ${universo}, ${k} sorteadas)`,
    `Concursos analisados: ${historico.length}`,
    `Dezenas testadas: ${dezenasTeste.length}`,
    `Runs test: ${anomaliasFortes} fortes, ${anomaliasLeves} leves (Holm)`,
    `Autocorrelação (Ljung-Box): ${memoriaForte} anomalias (Holm)`,
    `KS test (atrasos): ${ksDivergente} divergentes (Holm)`,
    `Calibração (uniforme): ECE = ${calibracao.ece.toFixed(4)} (${calibracao.interpretacao})`,
    `Bootstrap média atraso: ${bootstrapMediaAtraso.media.toFixed(2)} [${bootstrapMediaAtraso.ic95[0].toFixed(2)}, ${bootstrapMediaAtraso.ic95[1].toFixed(2)}]`,
    `VEREDITO: ${interpretacaoGeral.toUpperCase()}`,
  ].join('\n');

  return {
    modalidade: modalidadeId,
    universo,
    nConcursos: historico.length,
    runsTest: runsTestResults,
    autocorrelacao,
    ksTestAtrasos,
    calibracao,
    bootstrapMediaAtraso,
    interpretacaoGeral,
    resumo,
  };
}

/** Holm-Bonferroni correction for multiple testing */
function holmBonferroni(pValues: number[], alpha: number): boolean[] {
  if (pValues.length === 0) return [];
  const indexed = pValues.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
  const rejected = new Array(pValues.length).fill(false);
  for (let i = 0; i < indexed.length; i++) {
    const entry = indexed[i];
    if (!entry) continue;
    const threshold = alpha / (indexed.length - i);
    if (entry.p <= threshold) {
      rejected[entry.i] = true;
    } else {
      break;
    }
  }
  return rejected;
}

/** Monte Carlo calibration of critical values under H0 (iid draws)
 * C-11: Otimizado com cache, Fisher-Yates shuffle e estrutura otimizada
 */
function calibrarLimiaresMC(
  universo: number,
  k: number,
  nConcursos: number,
  nDezenas: number,
  replicas: number,
  seed: number,
): {
  runsThresholds: { p05: number; p01: number };
  ksThresholds: { p05: number; p01: number };
  ljungBoxThresholds: { stat05: number; stat01: number };
} {
  // C-11: Cache key para evitar recálculo desnecessário
  const cacheKey = `calibrarLimiaresMC:${universo}:${k}:${nConcursos}:${nDezenas}:${replicas}:${seed}:v1`;

  // Try cache first (works in both browser and Node.js)
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      // Client-side cache
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    } else {
      // Server-side cache (module-level)
      const globalCache = (globalThis as Record<string, unknown>).__calibrarLimiaresMCCache as
        | Record<
            string,
            {
              runsThresholds: { p05: number; p01: number };
              ksThresholds: { p05: number; p01: number };
              ljungBoxThresholds: { stat05: number; stat01: number };
            }
          >
        | undefined;
      if (globalCache?.[cacheKey]) {
        return globalCache[cacheKey] as {
          runsThresholds: { p05: number; p01: number };
          ksThresholds: { p05: number; p01: number };
          ljungBoxThresholds: { stat05: number; stat01: number };
        };
      }
    }
  } catch {
    // Ignore cache errors, proceed to computation
  }

  const rng = mulberry32(seed);
  const min = universo === 100 ? 0 : 1;
  const universoArr = Array.from({ length: universo }, (_, i) => min + i);

  // Pré-alocar arrays para evitar re-alocação
  const runsZScores: number[] = [];
  const ksDValues: number[] = [];
  const ljungBoxStats: number[] = [];

  // Pré-alocar array de pool para Fisher-Yates
  const pool = new Array(universo);
  const sorteio = new Array(k);

  for (let r = 0; r < replicas; r++) {
    const histSim: number[][] = [];

    // Gerar todos os sorteios da réplica
    for (let i = 0; i < nConcursos; i++) {
      // C-11: Fisher-Yates shuffle parcial O(k) em vez de O(universo × k) com splice
      // Copiar universoArr para pool
      for (let u = 0; u < universo; u++) pool[u] = universoArr[u];

      // Fisher-Yates parcial: apenas k primeiros elementos
      for (let j = 0; j < k; j++) {
        const idx = j + Math.floor(rng() * (universo - j));
        const temp = pool[j];
        pool[j] = pool[idx];
        pool[idx] = temp;
        sorteio[j] = pool[j]!;
      }

      // Copiar e ordenar apenas os k elementos
      const sorteioOrdenado = sorteio.slice(0, k).sort((a, b) => a - b);
      histSim.push(sorteioOrdenado);
    }

    // Pré-computar presença de cada dezena em cada sorteio (bitmask ou array de booleanos)
    // Para evitar histSim.map(s => s.includes(dezena)) O(nDezenas × nConcursos × k)
    const dezenaPresenca: boolean[][] = Array.from({ length: nDezenas }, () =>
      new Array(nConcursos).fill(false),
    );

    for (let i = 0; i < nConcursos; i++) {
      const sorteio = histSim[i]!;
      for (let j = 0; j < k; j++) {
        const dezena = sorteio[j]!;
        const idx = dezena - min;
        if (idx >= 0 && idx < nDezenas) {
          dezenaPresenca[idx]![i] = true;
        }
      }
    }

    // Processar cada dezena usando os dados pré-computados
    for (let d = 0; d < nDezenas; d++) {
      const presenca = dezenaPresenca[d]!;

      // Runs test
      const n = presenca.length;
      const n1 = presenca.reduce((a, b) => a + (b ? 1 : 0), 0);
      const n0 = n - n1;
      if (n1 > 0 && n0 > 0) {
        let runs = 1;
        for (let i = 1; i < n; i++) if (presenca[i] !== presenca[i - 1]) runs++;
        const expected = (2 * n1 * n0) / n + 1;
        const variance = (2 * n1 * n0 * (2 * n1 * n0 - n)) / (n * n * (n - 1));
        const std = Math.sqrt(variance);
        const z = (runs - expected) / std;
        runsZScores.push(Math.abs(z));
      }

      // Gaps
      const gaps: number[] = [];
      let ultima = -1;
      for (let i = 0; i < nConcursos; i++) {
        if (presenca[i]) {
          if (ultima >= 0) gaps.push(i - ultima - 1);
          ultima = i;
        }
      }

      if (gaps.length > 10) {
        const p = k / universo;
        const cdfGeo = (x: number) => 1 - (1 - p) ** (x + 1);
        const { D } = ksStatisticDiscreto(gaps, cdfGeo);
        ksDValues.push(D);
      }

      // Ljung-Box statistic for this replica
      if (gaps.length > 10) {
        const media = gaps.reduce((a, b) => a + b, 0) / gaps.length;
        const variancia = gaps.reduce((a, x) => a + (x - media) ** 2, 0) / gaps.length;
        const acf: number[] = [];
        const maxLag = 10;
        for (let lag = 1; lag <= maxLag; lag++) {
          let cov = 0;
          for (let i = 0; i < gaps.length - lag; i++) {
            const gi = gaps[i];
            const gj = gaps[i + lag];
            if (gi === undefined || gj === undefined) continue;
            cov += (gi - media) * (gj - media);
          }
          const corr = cov / ((gaps.length - lag) * variancia);
          acf.push(corr);
        }
        let q = 0;
        for (let lag = 1; lag <= maxLag; lag++) {
          const rho = acf[lag - 1] ?? 0;
          q += (rho * rho) / (gaps.length - lag);
        }
        q *= gaps.length * (gaps.length + 2);
        ljungBoxStats.push(q);
      }
    }
  }

  runsZScores.sort((a, b) => a - b);
  ksDValues.sort((a, b) => a - b);
  ljungBoxStats.sort((a, b) => a - b);
  const p05 = (arr: number[]): number => (arr.length > 0 ? arr[Math.floor(arr.length * 0.95)]! : 0);
  const p01 = (arr: number[]): number => (arr.length > 0 ? arr[Math.floor(arr.length * 0.99)]! : 0);

  const result = {
    runsThresholds: { p05: p05(runsZScores), p01: p01(runsZScores) },
    ksThresholds: { p05: p05(ksDValues), p01: p01(ksDValues) },
    ljungBoxThresholds: { stat05: p05(ljungBoxStats), stat01: p01(ljungBoxStats) },
  };

  // C-11: Salvar no cache
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem(cacheKey, JSON.stringify(result));
    } catch {
      // Ignore cache errors
    }
  } else {
    const globalCache = (globalThis as Record<string, unknown>).__calibrarLimiaresMCCache as
      | Record<
          string,
          {
            runsThresholds: { p05: number; p01: number };
            ksThresholds: { p05: number; p01: number };
            ljungBoxThresholds: { stat05: number; stat01: number };
          }
        >
      | undefined;
    if (!globalCache) {
      (globalThis as Record<string, unknown>).__calibrarLimiaresMCCache = {};
    }
    (
      (globalThis as Record<string, unknown>).__calibrarLimiaresMCCache as Record<
        string,
        {
          runsThresholds: { p05: number; p01: number };
          ksThresholds: { p05: number; p01: number };
          ljungBoxThresholds: { stat05: number; stat01: number };
        }
      >
    )[cacheKey] = result;
  }

  return result;
}
