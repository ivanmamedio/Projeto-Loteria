/**
 * F11 — Filtros de equilíbrio de combinações.
 * Usa quantis calibrados via Monte Carlo (filters-calibrated.ts) quando disponíveis,
 * caso contrário usa aproximação analítica (corrigida para variância de soma²).
 */

import { combCached } from './combinatorics';
import { obterFiltrosCalibrados } from './filters-calibrated';

export interface FiltroResultado {
  dezenas: number[];
  soma: number;
  somaQuadrados: number;
  pares: number;
  impares: number;
  atraso: number;
}

function minUniverso(N: number): number {
  return N === 100 ? 0 : 1;
}

function maxUniverso(N: number): number {
  return N === 100 ? 99 : N;
}

function evensCount(N: number): number {
  return Math.floor(N / 2);
}

/**
 * CDF Hipergeométrica exata usando BigInt (sem perda de precisão).
 * Retorna fração simplificada + valor decimal para compatibilidade.
 */
function hypergeometricCdfExact(
  M: number,
  K: number,
  n: number,
  h: number,
): { numerador: bigint; denominador: bigint; valor: number } {
  const total = combCached(M, n);
  if (total === 0n) return { numerador: 0n, denominador: 1n, valor: 0 };

  let cum = 0n;
  const hi = Math.min(h, Math.min(K, n));
  for (let i = 0; i <= hi; i++) {
    cum += combCached(K, i) * combCached(M - K, n - i);
  }

  // Para BigInt, usar gcd BigInt
  const gBig = gcdBigInt(cum, total);
  return {
    numerador: cum / gBig,
    denominador: total / gBig,
    valor: Number(cum) / Number(total),
  };
}

/** MDC para BigInt (copiado localmente para evitar dependência circular) */
function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = a;
  let y = b;
  while (y !== 0n) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

export function filtrosEquilibrio(N: number, k: number, limiar = 0.1) {
  const M = N;
  const K = evensCount(N);
  const n = k;

  // Tentar usar valores calibrados via Monte Carlo (mais precisos)
  const modalidadeId =
    N === 60
      ? 'mega-sena'
      : N === 25
        ? 'lotofacil'
        : N === 80
          ? 'quina'
          : N === 100
            ? 'lotomania'
            : null;
  const calibrados = modalidadeId ? obterFiltrosCalibrados(modalidadeId, k) : null;

  if (calibrados) {
    // Usar quantis calibrados (cobertura ~80% bilateral)
    // Converter para o formato esperado (limiar = 0.1 -> 80% central = 10% cada cauda)
    const paresMin = calibrados.pares.min;
    const paresMax = calibrados.pares.max;
    const imparesMin = calibrados.impares.min;
    const imparesMax = calibrados.impares.max;
    const somaMin = calibrados.soma.min;
    const somaMax = calibrados.soma.max;
    const somaQuadradosMin = calibrados.somaQuadrados.min;
    const somaQuadradosMax = calibrados.somaQuadrados.max;
    const maxPorFaixa = calibrados.maxPorFaixa;

    return {
      somaMin,
      somaMax,
      somaQuadradosMin,
      somaQuadradosMax,
      paresMin,
      paresMax,
      imparesMin,
      imparesMax,
      maxPorFaixa,
    };
  }

  // Se não houver calibrado para este (modalidade, tamanhoAposta),
  // usar a aproximação analítica abaixo (já considera k).

  // Fallback: aproximação analítica (corrigida para variância de soma²)
  // Encontrar paresMin: menor h tal que P(X <= h) > limiar
  let paresMin = 0;
  for (let h = 0; h <= n; h++) {
    const cdf = hypergeometricCdfExact(M, K, n, h);
    if (cdf.valor > limiar) {
      paresMin = h;
      break;
    }
  }

  // Encontrar paresMax: maior h tal que P(X >= h) > limiar
  // P(X >= h) = 1 - P(X <= h-1)
  let paresMax = n;
  for (let h = n; h >= 0; h--) {
    const cdf = h === 0 ? { valor: 1 } : hypergeometricCdfExact(M, K, n, h - 1);
    const surv = 1 - cdf.valor;
    if (surv > limiar) {
      paresMax = h;
      break;
    }
  }

  const min = minUniverso(N);
  const max = maxUniverso(N);
  const mediaTeorica = (k * (min + max)) / 2;
  const sigmaU2 = (N * N - 1) / 12;
  const variancia = (k * sigmaU2 * (N - k)) / (N - 1 || 1);
  const sigma = Math.sqrt(variancia);
  const z = 1.2816; // 80% intervalo bilateral
  const somaMin = Math.floor(mediaTeorica - z * sigma);
  const somaMax = Math.ceil(mediaTeorica + z * sigma);

  // Soma dos quadrados: variância corrigida para uniforme
  // Var(X²) = 4N⁴/45 (não 2σ⁴)
  const mediaDezena = (min + max) / 2;
  const varianciaDezena = (N * N - 1) / 12;
  const mediaSomaQuadrados = k * (varianciaDezena + mediaDezena * mediaDezena);
  // Correção: Var(X²) ≈ 4N⁴/45 para uniforme em [0, N] (aprox 6x maior que 2σ⁴)
  const varianciaSomaQuadrados = k * ((4 * N ** 4) / 45);
  const sigmaSomaQuadrados = Math.sqrt(varianciaSomaQuadrados);
  const somaQuadradosMin = Math.floor(mediaSomaQuadrados - z * sigmaSomaQuadrados);
  const somaQuadradosMax = Math.ceil(mediaSomaQuadrados + z * sigmaSomaQuadrados);

  const numFaixas = Math.max(1, Math.ceil(N / 10));
  // maxPorFaixa calibrado por quantil da hipergeométrica multivariada (mantém ~90% da massa)
  const maxPorFaixa = Math.ceil(k / numFaixas) + Math.ceil(Math.sqrt(k / numFaixas));

  return {
    somaMin,
    somaMax,
    somaQuadradosMin,
    somaQuadradosMax,
    paresMin,
    paresMax,
    imparesMin: k - paresMax,
    imparesMax: k - paresMin,
    maxPorFaixa,
  };
}

export function verificaFiltros(
  dezenas: number[],
  N: number,
  filtros = filtrosEquilibrio(N, dezenas.length),
) {
  // Verificar maxPorFaixa (distribuição por faixas de 10)
  const minUniv = N === 100 ? 0 : 1;
  const contagemFaixa = new Map<number, number>();
  for (const d of dezenas) {
    const faixa = Math.floor((d - minUniv) / 10);
    contagemFaixa.set(faixa, (contagemFaixa.get(faixa) ?? 0) + 1);
  }
  for (const c of contagemFaixa.values()) {
    if (c > filtros.maxPorFaixa)
      return { passa: false, soma: 0, somaQuadrados: 0, pares: 0, impares: 0 };
  }

  const soma = dezenas.reduce((a, b) => a + b, 0);
  const somaQuadrados = dezenas.reduce((a, b) => a + b * b, 0);
  const pares = dezenas.filter((d) => d % 2 === 0).length;
  const impares = dezenas.length - pares;

  const passa =
    soma >= filtros.somaMin &&
    soma <= filtros.somaMax &&
    somaQuadrados >= filtros.somaQuadradosMin &&
    somaQuadrados <= filtros.somaQuadradosMax &&
    pares >= filtros.paresMin &&
    pares <= filtros.paresMax &&
    impares >= filtros.imparesMin &&
    impares <= filtros.imparesMax;

  return {
    passa,
    soma,
    somaQuadrados,
    pares,
    impares,
  };
}

/**
 * Filtro opcional: evitar padrão de calendário (muitas dezenas <= 31).
 * Desligado por padrão.
 */
export function evitaPadraoCalendario(dezenas: number[], limite = 0.6): boolean {
  if (dezenas.length === 0) return true;
  const pequenas = dezenas.filter((d) => d >= 1 && d <= 31).length;
  return pequenas / dezenas.length <= limite;
}
