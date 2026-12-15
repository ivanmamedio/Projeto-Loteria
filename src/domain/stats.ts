/**
 * F4-F7 e F13 - Estatisticas do historico.
 * Referencia: tasks_loteria.md - F4-F7 e F13 (frequencia, atraso, z, chi2, soma, paridade)
 *
 * Cada funcao recebe array de resultados e devolve a metrica solicitada.
 * Usa numeros normais (Number) para desempenho.
 */

import { combCached } from './combinatorics';

export interface DezenaRegistry {
  modalidade: string;
  dezenas: number[];
}

// F4: Frequencia de cada dezena no historico
export function frequenciaDezenas(registro: number[][]): Record<number, number> {
  const freq: Record<number, number> = {};

  for (const concursos of registro) {
    for (const dezena of concursos) {
      freq[dezena] = (freq[dezena] ?? 0) + 1;
    }
  }

  return freq;
}

// F5: Atraso de uma dezena (N-1 - indice da ultima aparicao; N se nunca apareceu)
export function atrasoAcumulado(registro: number[][], dezena: number): number {
  const N = registro.length;
  if (N === 0) return 0;

  let ultimoIndice = -1;
  for (let i = 0; i < N; i++) {
    const sortido = registro[i] ?? [];
    if (sortido.includes(dezena)) ultimoIndice = i;
  }

  if (ultimoIndice === -1) return N;
  return N - 1 - ultimoIndice;
}

// F6: Valor-z de uma dezena
export function valorZ(observado: number, esperado: number, desvioPadrao: number): number {
  if (desvioPadrao === 0) return 0;
  return (observado - esperado) / desvioPadrao;
}

/**
 * Log-gamma (aproximação de Lanczos, precisão ~1e-15)
 * Usado para p-valor exato do qui-quadrado via incomplete gamma
 */
function logGamma(z: number): number {
  if (z <= 0) return Number.NaN;
  // Coeficientes de Lanczos g=7
  const p = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  const zz = z - 1;
  let x = p[0];
  if (x === undefined) return Number.NaN;
  for (let i = 1; i < p.length; i++) {
    const pi = p[i];
    if (pi !== undefined) x += pi / (zz + i);
  }
  const t = zz + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (zz + 0.5) * Math.log(t) - t + Math.log(x);
}

/**
 * Incomplete gamma lower regularized: P(s, x) = γ(s, x) / Γ(s)
 * Série convergente para x < s+1
 */
function lowerGamma(s: number, x: number): number {
  if (x <= 0) return 0;
  if (s <= 0) return 1;

  // Série convergente para x < s+1: γ(s,x)/Γ(s) = e^(-x) x^s Σ_{k=0}^∞ x^k / (s(s+1)...(s+k)) / Γ(s)
  // A série é: 1/s + x/(s(s+1)) + x^2/(s(s+1)(s+2)) + ...
  if (x < s + 1) {
    let sum = 0;
    let term = 1 / s; // k=0 term: 1/s
    for (let k = 0; k < 200; k++) {
      sum += term;
      term *= x / (s + k + 1);
      if (Math.abs(term) < 1e-15) break;
    }
    return sum * Math.exp(-x + s * Math.log(x) - logGamma(s));
  }

  // Para x ≥ s+1, use a complementar: P(s,x) = 1 - Q(s,x)
  // Q(s,x) = Γ(s,x)/Γ(s) = gammaQ(s, x)
  return 1 - gammaQ(s, x);
}

/**
 * Gamma function upper regularized: Q(s, x) = Γ(s,x) / Γ(s)
 * Implementação baseada em Numerical Recipes gcf (seção 6.2), algoritmo de Lentz para fração contínua.
 * Validado contra scipy com erro ≤ 1e-14.
 */
function gammaQ(s: number, x: number): number {
  if (x <= 0) return 1;
  if (s <= 0) return 0;

  if (x < s + 1) {
    // Série convergente para Q(s,x) = 1 - P(s,x)
    // P(s,x) = e^(-x) x^s Σ_{k=0}^∞ x^k / (s(s+1)...(s+k)) / Γ(s)
    // A série é: 1/s + x/(s(s+1)) + x^2/(s(s+1)(s+2)) + ...
    let sum = 0;
    let term = 1 / s; // k=0 term: 1/s
    for (let k = 0; k < 200; k++) {
      sum += term;
      term *= x / (s + k + 1);
      if (Math.abs(term) < 1e-15) break;
    }
    const p = sum * Math.exp(-x + s * Math.log(x) - logGamma(s));
    return 1 - p;
  }

  // Continuação fracionária para Q(s,x) = Γ(s,x)/Γ(s)
  // Algoritmo de Lentz (Numerical Recipes gcf, seção 6.2)
  // CF = b0 + a1/(b1 + a2/(b2 + a3/(b3 + ...)))
  // b0 = x + 1 - s
  // an = n*(s-n) para n >= 1
  // bn = x + 2n + 1 - s para n >= 1 (ou seja, bn = b0 + 2n)

  const ITMAX = 200;
  const EPS = 1e-14;
  const FPMIN = 1e-30;

  let b = x + 1.0 - s;
  let c = 1.0 / FPMIN;
  let d = 1.0 / b;
  let h = d;

  for (let n = 1; n <= ITMAX; n++) {
    const an = n * (s - n);
    b += 2.0;

    d = an * d + b;
    if (Math.abs(d) < FPMIN) d = FPMIN;

    c = b + an / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;

    d = 1.0 / d;
    const del = d * c;
    h *= del;

    if (Math.abs(del - 1.0) < EPS) break;
  }

  // Q(s,x) = e^(-x + s*log(x) - logGamma(s)) * h
  return Math.exp(-x + s * Math.log(x) - logGamma(s)) * h;
}

/**
 * p-valor exato do qui-quadrado: P(χ² > x) = Q(k/2, x/2) = Γ(k/2, x/2) / Γ(k/2)
 * Gama incompleta superior regularizada.
 * Substitui Wilson-Hilferty (aproximação) por cálculo exato via incomplete gamma.
 */
export function pValorChiQuadradoExato(chi2: number, graus: number): number {
  if (chi2 <= 0) return 1;
  if (graus <= 0) return 0;
  const s = graus / 2;
  const x = chi2 / 2;
  // p-valor = Q(s,x) = Γ(s,x)/Γ(s) = gammaQ(s, x)
  const q = gammaQ(s, x);
  return Math.max(0, Math.min(1, q));
}

// F7: Qui-quadrado ajustado (chi2) de uniformidade das dezenas
// Correção de população finita: cada concurso sorteia k dezenas sem reposição de N.
// A variância da contagem de cada dezena é E·(1 - k/N), logo o χ² de Pearson tem
// média ≈ N - k. O fator de correção é 1 / (1 - k/N) = N / (N - k).
export function quiQuadrado(
  registros: number[][],
  universo: number,
): { chi2: number; graus: number; pValor: number } {
  const totalConcursos = registros.length;
  const dezenasPorSorteio = registros[0]?.length ?? 0;
  const k = dezenasPorSorteio; // números sorteados por concurso

  // Determina se as dezenas são 0-based (ex.: Lotomania) ou 1-based.
  let minObs = Number.POSITIVE_INFINITY;
  for (const sorteio of registros) {
    for (const d of sorteio) {
      if (d < minObs) minObs = d;
    }
  }
  const zeroBased = minObs === 0;
  const offset = zeroBased ? 0 : 1;

  // Contar ocorrencias
  const contagens = new Array(universo).fill(0);
  for (const sorteio of registros) {
    for (const d of sorteio) {
      if (d >= offset && d < offset + universo) contagens[d - offset]++;
    }
  }

  // Esperado sob uniformidade
  const esperado = (totalConcursos * dezenasPorSorteio) / universo;
  if (esperado === 0) return { chi2: 0, graus: universo - 1, pValor: 1 };

  // Qui-quadrado bruto (Pearson)
  let chi2Bruto = 0;
  for (let i = 0; i < universo; i++) {
    const diff = contagens[i] - esperado;
    chi2Bruto += (diff * diff) / esperado;
  }

  // Correção de população finita (amostragem sem reposição)
  // χ²_ajustado = χ²_bruto / (1 - k/N) = χ²_bruto * N / (N - k)
  const fatorCorrecao = universo / (universo - k);
  const chi2 = chi2Bruto * fatorCorrecao;

  const graus = universo - 1;
  // USA p-VALOR EXATO (incomplete gamma) em vez de Wilson-Hilferty
  const pValor = pValorChiQuadradoExato(chi2, graus);

  return { chi2, graus, pValor };
}

// F13: Variancia amostral da soma das dezenas
export function varianciaSomaDezenas(registros: number[][], _universo: number): number {
  const somas: number[] = [];
  for (const sorteio of registros) {
    const soma = sorteio.reduce((acc, d) => acc + d, 0);
    somas.push(soma);
  }

  const n = somas.length;
  if (n <= 1) return 0;

  const media = somas.reduce((acc, s) => acc + s, 0) / n;
  const variancia = somas.reduce((acc, s) => acc + (s - media) ** 2, 0) / (n - 1);

  return variancia;
}

// Helpers de janela e distribuicoes (T3.7)
export function ultimosN<T>(registros: T[], n: number): T[] {
  if (n <= 0) return [];
  return registros.slice(Math.max(0, registros.length - n));
}

export function mediaSoma(registros: number[][]): number {
  if (registros.length === 0) return 0;
  const somas = registros.map((r) => r.reduce((a, b) => a + b, 0));
  return somas.reduce((a, b) => a + b, 0) / somas.length;
}

export function distribuicaoSomas(registros: number[][]): Record<number, number> {
  const dist: Record<number, number> = {};
  for (const r of registros) {
    const soma = r.reduce((a, b) => a + b, 0);
    dist[soma] = (dist[soma] ?? 0) + 1;
  }
  return dist;
}

// Fórmulas complementares de probabilidade (hipergeométrica) e análise descritiva
export function combinacoes(n: number, k: number): number {
  if (k < 0 || k > n || n < 0) return 0;
  if (k === 0 || k === n) return 1;
  // Usar BigInt (combCached) para evitar perda de precisão em valores grandes
  // (ex.: C(100,20) ≈ 5×10^20 excede Number.MAX_SAFE_INTEGER)
  // Nota: para valores muito grandes, a conversão para Number perde precisão.
  // Use combCached diretamente para cálculos que exigem precisão total.
  return Number(combCached(n, Math.min(k, n - k)));
}

/**
 * Calcula combinação usando BigInt para precisão total.
 * Retorna BigInt para evitar perda de precisão em valores grandes (ex.: Lotomania C(100,20)).
 */
export function combinacoesBigInt(n: number, k: number): bigint {
  if (k < 0 || k > n || n < 0) return 0n;
  if (k === 0 || k === n) return 1n;
  return combCached(n, Math.min(k, n - k));
}

export function probabilidadeAcertos(
  universo: number,
  sorteados: number,
  apostados: number,
  acertos: number,
): number {
  if (acertos < 0 || acertos > Math.min(sorteados, apostados)) return 0;
  // Usar BigInt para precisão total no cálculo da probabilidade
  const favoraveis =
    combinacoesBigInt(sorteados, acertos) *
    combinacoesBigInt(universo - sorteados, apostados - acertos);
  const total = combinacoesBigInt(universo, apostados);
  if (total === 0n) return 0;
  // Converter apenas o resultado final para Number
  return Number(favoraveis) / Number(total);
}

export function distribuicaoAcertos(
  universo: number,
  sorteados: number,
  apostados: number,
): { acertos: number; probabilidade: number }[] {
  const max = Math.min(sorteados, apostados);
  const saida: { acertos: number; probabilidade: number }[] = [];
  for (let j = 0; j <= max; j++) {
    saida.push({
      acertos: j,
      probabilidade: probabilidadeAcertos(universo, sorteados, apostados, j),
    });
  }
  return saida;
}

export function hitsEsperados(universo: number, sorteados: number, apostados: number): number {
  if (universo === 0) return 0;
  return (apostados * sorteados) / universo;
}

export function varianciaAcertos(universo: number, sorteados: number, apostados: number): number {
  if (universo <= 1) return 0;
  const p = sorteados / universo;
  return apostados * p * (1 - p) * ((universo - apostados) / (universo - 1));
}

export function desvioAcertos(universo: number, sorteados: number, apostados: number): number {
  return Math.sqrt(varianciaAcertos(universo, sorteados, apostados));
}

export function mediaSomaTeorica(universo: number, sorteados: number): number {
  // Para universo 1..N (Mega-Sena, Lotofácil, Quina): média = (1 + universo) / 2
  // Para universo 0..N-1 (Lotomania): média = (0 + universo - 1) / 2 = (universo - 1) / 2
  const mediaDezena = universo === 100 ? (universo - 1) / 2 : (universo + 1) / 2;
  return sorteados * mediaDezena;
}

export function varianciaSomaTeorica(universo: number, sorteados: number): number {
  if (universo <= sorteados) return 0;
  // Variância de soma de k sorteios sem reposição de 1..N ou 0..N-1:
  // Var = k * (N² - 1)/12 * (N - k)/(N - 1)
  return (
    (sorteados * (universo * universo - 1) * (universo - sorteados)) / (12 * (universo - 1 || 1))
  );
}

export function desvioSomaTeorica(universo: number, sorteados: number): number {
  return Math.sqrt(varianciaSomaTeorica(universo, sorteados));
}

export function gapMedioTeorico(universo: number, sorteados: number): number {
  if (sorteados <= 0) return universo;
  // Para universo 1..N: (N+1)/(k+1); Para 0..N-1 (Lotomania): N/(k+1)
  const numerador = universo === 100 ? universo : universo + 1;
  return numerador / (sorteados + 1);
}

export function paridadeEsperada(
  universo: number,
  sorteados: number,
): { pares: number; impares: number } {
  const paresUniverso = Math.floor(universo / 2);
  const esperadoPares = sorteados * (paresUniverso / universo);
  return { pares: esperadoPares, impares: sorteados - esperadoPares };
}

export function distribuicaoPares(registros: number[][]): { pares: number; impares: number } {
  let pares = 0;
  let impares = 0;
  for (const r of registros) {
    for (const d of r) {
      if (d % 2 === 0) pares++;
      else impares++;
    }
  }
  return { pares, impares };
}
