/**
 * F10 — Amostragem sem reposição com viés zero.
 * Referência: tasks_loteria.md — F10 (amostragem ponderada sem reposição)
 *
 * A amostragem usa floats em [0, 1) gerados por PRNG.
 * NUNCA usar Math.random() diretamente; o PRNG é injetado como parâmetro.
 */

import { mulberry32, newSeed } from './rng';

/**
 * Clamp seguro para evitar log(0) ou log(1)
 */
function safeRng(rng: () => number): number {
  const u = rng();
  // Mulberry32 retorna [0, 1), mas pode retornar 0 exatamente
  // Clamp para (0, 1) para log seguro
  // RNG-01: Usar Number.EPSILON (não Number.MIN_VALUE) para garantir intervalo aberto (0, 1)
  if (u <= 0) return Number.EPSILON;
  if (u >= 1) return 1 - Number.EPSILON;
  return u;
}

/**
 * Amostragem sem reposição de `k` itens de `n` (índices 0..n-1) usando o
 * algoritmo de Fisher–Yates com probabilidade uniforme.
 *
 * @param n     Tamanho do universo (índices de 0 a n-1).
 * @param k     Quantidade de itens a extrair (k <= n).
 * @param rng   Função PRNG retornando [0, 1).
 * @returns     Índices sorteados, em ordem de sorteio.
 */
export function sampleNoReplace(
  n: number,
  k: number,
  rng: () => number = () => mulberry32(newSeed()).next(),
): number[] {
  if (k > n) throw new Error(`k (${k}) não pode ser maior que n (${n})`);
  if (k <= 0) return [];

  // Índices disponíveis — vetor simples para Fisher–Yates parcial
  const indices = Array.from({ length: n }, (_, i) => i);

  const resultados: number[] = [];

  // Fisher–Yates parcial: iterar de 0 até k-1, escolher j em [i, n-1],
  // trocar array[i] com array[j], e pegar array[i] (que agora contém jVal).
  // Isso garante distribuição uniforme: cada combinação de k de n tem
  // a mesma probabilidade de ser sorteada.
  for (let i = 0; i < k; i++) {
    const j = i + Math.floor(safeRng(rng) * (n - i));
    // Troca: o item sorteado vai para posição i
    const tmp = indices[i]!;
    indices[i] = indices[j]!;
    indices[j] = tmp;
    resultados.push(indices[i]!);
  }

  return resultados;
}

/**
 * Algoritmo de reservoir sampling (para streaming, quando `n` desconhecido
 * ou muito grande).
 */
export function reservoirSample<T>(
  it: Iterable<T>,
  k: number,
  rng: () => number = () => mulberry32(newSeed()).next(),
): T[] {
  const reservoir: T[] = [];
  let count = 0;

  for (const item of it) {
    if (count < k) {
      reservoir.push(item);
    } else {
      const j = Math.floor(safeRng(rng) * (count + 1));
      if (j < k) {
        reservoir[j] = item;
      }
    }
    count++;
  }

  return reservoir;
}

/**
 * Amostragem ponderada sem reposição via algoritmo Efraimidis-Spirakis (2006).
 * Cada item i recebe key_i = -ln(U_i) / w_i onde U_i ~ Uniform(0,1).
 * Retorna os k itens com maiores keys (menores key primeiro).
 *
 * Complexidade: O(n log n) usando sort completo.
 *
 * @param pool    Array de itens (números das dezenas)
 * @param weights Pesos positivos para cada item (mesmo tamanho de pool)
 * @param k       Quantidade a amostrar (k <= pool.length)
 * @param rng     PRNG retornando [0, 1)
 * @returns       k itens amostrados, ordenados ascendentemente
 */
export function sampleWeighted(
  pool: readonly number[],
  weights: readonly number[],
  k: number,
  rng: () => number,
): number[] {
  const n = pool.length;
  if (k >= n) return [...pool].sort((a, b) => a - b);
  if (k <= 0) return [];

  // Efraimidis-Spirakis (2006): key_i = -ln(U_i) / w_i
  // MAIOR peso -> MENOR key -> deve ser MANTIDO (top-k menores keys)
  // Usamos sort completo O(n log n) em vez de heap manual para simplicidade e correção.
  const items: Array<{ n: number; key: number }> = [];

  for (let i = 0; i < n; i++) {
    const peso = weights[i] ?? 1;
    // Peso inválido (0, negativo, NaN) = probabilidade zero -> pula
    if (!(peso > 0)) continue;
    const dezena = pool[i];
    if (dezena === undefined) continue;
    const u = safeRng(rng);
    const key = -Math.log(u) / peso; // Distribuição exponencial com rate = w

    items.push({ n: dezena, key });
  }

  // Se não temos itens válidos suficientes, lançar erro em vez de retornar silenciosamente com menos
  if (items.length < k) {
    throw new Error(
      `sampleWeighted: apenas ${items.length} dezenas com peso válido, mas k=${k} solicitado`,
    );
  }

  // Ordenar por key (menor primeiro = maior peso primeiro)
  items.sort((a, b) => a.key - b.key);

  // Extrair os k primeiros e ordenar por valor da dezena
  return items
    .slice(0, k)
    .map((x) => x.n)
    .sort((a, b) => a - b);
}
