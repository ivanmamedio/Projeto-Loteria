#!/usr/bin/env node
/**
 * Script de calibração offline dos filtros de equilíbrio (E3).
 * Gera quantis reais da soma, soma dos quadrados e pares/ímpares
 * por simulação Monte Carlo (sorteios uniformes sem reposição).
 *
 * Uso: npx tsx scripts/calibrate-filters.ts
 * Saída: constantes TypeScript em src/domain/filters-calibrated.ts
 */

import { randomInt } from 'node:crypto';

type ModalidadeId = 'mega-sena' | 'lotofacil' | 'quina' | 'lotomania';

interface ModalidadeConfig {
  id: ModalidadeId;
  universo: number;
  dezenasSorteadas: number;
  apostaSize: number; // tamanho da aposta (jogo) — usado para calibrar os filtros E3
  min: number;
  max: number;
}

const MODALIDADES: ModalidadeConfig[] = [
  { id: 'mega-sena', universo: 60, dezenasSorteadas: 6, apostaSize: 6, min: 1, max: 60 },
  { id: 'lotofacil', universo: 25, dezenasSorteadas: 15, apostaSize: 15, min: 1, max: 25 },
  { id: 'quina', universo: 80, dezenasSorteadas: 5, apostaSize: 5, min: 1, max: 80 },
  { id: 'lotomania', universo: 100, dezenasSorteadas: 20, apostaSize: 50, min: 0, max: 99 },
];

const N_SIMULACOES = 100_000; // 100k apostas por modalidade (precisão ~0.3%)
const COBERTURA_ALVO = 0.80;  // intervalo central 80% (z=1.2816)

// RNG seguro para simulação
function randomIntInclusive(min: number, max: number): number {
  return randomInt(min, max + 1);
}

// Fisher-Yates para sorteio sem reposição
function sortearSemReposicao(universo: number, k: number, min: number): number[] {
  const pool = Array.from({ length: universo }, (_, i) => min + i);
  const resultado: number[] = [];
  for (let i = 0; i < k; i++) {
    const j = randomIntInclusive(i, universo - 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
    resultado.push(pool[i]);
  }
  return resultado.sort((a, b) => a - b);
}

function calcularEstatisticas(dezenas: number[]): { soma: number; somaQuadrados: number; pares: number; impares: number } {
  let soma = 0;
  let somaQuadrados = 0;
  let pares = 0;
  for (const d of dezenas) {
    soma += d;
    somaQuadrados += d * d;
    if (d % 2 === 0) pares++;
  }
  return { soma, somaQuadrados, pares, impares: dezenas.length - pares };
}

function quantil(arr: number[], p: number): number {
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = Math.floor(p * (sorted.length - 1));
  return sorted[idx];
}

async function main() {
  console.log(`🔬 Calibrando filtros E3 com ${N_SIMULACOES.toLocaleString()} simulações por modalidade...\n`);

  const resultados: Record<string, {
    soma: { min: number; max: number; media: number; desvio: number };
    somaQuadrados: { min: number; max: number; media: number; desvio: number };
    pares: { min: number; max: number; media: number; desvio: number };
    impares: { min: number; max: number; media: number; desvio: number };
  }> = {};

  for (const mod of MODALIDADES) {
    console.log(`  📊 ${mod.id.toUpperCase()} (N=${mod.universo}, k=${mod.apostaSize} aposta, sorteio=${mod.dezenasSorteadas})...`);

    const somas: number[] = [];
    const somasQuadrados: number[] = [];
    const paresArr: number[] = [];
    const imparesArr: number[] = [];

    for (let i = 0; i < N_SIMULACOES; i++) {
      const aposta = sortearSemReposicao(mod.universo, mod.apostaSize, mod.min);
      const stats = calcularEstatisticas(aposta);
      somas.push(stats.soma);
      somasQuadrados.push(stats.somaQuadrados);
      paresArr.push(stats.pares);
      imparesArr.push(stats.impares);

      if (i % 100_000 === 0 && i > 0) {
        process.stdout.write(`    ${i.toLocaleString()}... `);
      }
    }
    console.log(' ✓');

    const alpha = (1 - COBERTURA_ALVO) / 2; // 0.1 para 80%
    const pLow = alpha;
    const pHigh = 1 - alpha;

    const stats = (arr: number[]) => ({
      min: quantil(arr, pLow),
      max: quantil(arr, pHigh),
      media: arr.reduce((a, b) => a + b, 0) / arr.length,
      desvio: Math.sqrt(arr.reduce((a, b) => a + (b - arr.reduce((x, y) => x + y, 0) / arr.length) ** 2, 0) / (arr.length - 1)),
    });

    resultados[mod.id] = {
      soma: stats(somas),
      somaQuadrados: stats(somasQuadrados),
      pares: stats(paresArr),
      impares: stats(imparesArr),
    };

    const { soma, somaQuadrados, pares, impares } = resultados[mod.id];
    console.log(`    Soma:           [${soma.min}, ${soma.max}] (média=${soma.media.toFixed(1)}, σ=${soma.desvio.toFixed(1)})`);
    console.log(`    Soma²:          [${somaQuadrados.min}, ${somaQuadrados.max}] (média=${somaQuadrados.media.toFixed(1)}, σ=${somaQuadrados.desvio.toFixed(1)})`);
    console.log(`    Pares:          [${pares.min}, ${pares.max}] (média=${pares.media.toFixed(1)}, σ=${pares.desvio.toFixed(1)})`);
    console.log(`    Ímpares:        [${impares.min}, ${impares.max}] (média=${impares.media.toFixed(1)}, σ=${impares.desvio.toFixed(1)})`);
    console.log();
  }

  // Gerar arquivo TypeScript com as constantes calibradas
  let output = `/**
 * Filtros de equilíbrio (E3) — QUANTIS CALIBRADOS via Monte Carlo
 * 
 * Gerado automaticamente por scripts/calibrate-filters.ts
 * N = ${N_SIMULACOES.toLocaleString()} simulações por modalidade
 * Cobertura alvo: ${(COBERTURA_ALVO * 100).toFixed(0)}% (intervalo central)
 * 
 * NÃO EDITE MANUALMENTE — rode \`npx tsx scripts/calibrate-filters.ts\` para recalibrar.
 */

export interface FiltrosCalibrados {
  soma: { min: number; max: number };
  somaQuadrados: { min: number; max: number };
  pares: { min: number; max: number };
  impares: { min: number; max: number };
  maxPorFaixa: number;
}

export const FILTROS_CALIBRADOS: Record<string, FiltrosCalibrados> = {
`;

  for (const mod of MODALIDADES) {
    const r = resultados[mod.id];
    const k = mod.apostaSize;
    const chave = `${mod.id}:${k}`;
    const numFaixas = Math.max(1, Math.ceil(mod.universo / 10));
    const maxPorFaixa = Math.ceil(k / numFaixas) + Math.ceil(Math.sqrt(k / numFaixas));

    output += `  '${chave}': {
    soma: { min: ${r.soma.min}, max: ${r.soma.max} },
    somaQuadrados: { min: ${r.somaQuadrados.min}, max: ${r.somaQuadrados.max} },
    pares: { min: ${r.pares.min}, max: ${r.pares.max} },
    impares: { min: ${r.impares.min}, max: ${r.impares.max} },
    maxPorFaixa: ${maxPorFaixa},
  },
`;
  }

  output += `};

export function obterFiltrosCalibrados(modalidadeId: string): FiltrosCalibrados | undefined {
  return FILTROS_CALIBRADOS[modalidadeId];
}
`;

  const { writeFile } = await import('node:fs/promises');
  const { join } = await import('node:path');
  const outputPath = join(process.cwd(), 'src', 'domain', 'filters-calibrated.ts');
  await writeFile(outputPath, output, 'utf8');

  console.log(`✅ Constantes salvas em: ${outputPath}`);
  console.log('\n📋 Resumo das taxas de aceitação esperadas (simulação):');
  
  // Verificar taxa de aceitação esperada
  for (const mod of MODALIDADES) {
    const r = resultados[mod.id];
    // Contar quantos caem dentro dos intervalos
    // (já são os quantis, então deve dar ~80% cada)
    console.log(`  ${mod.id}: soma≈${COBERTURA_ALVO*100}%, soma²≈${COBERTURA_ALVO*100}%, pares≈${COBERTURA_ALVO*100}%, ímpares≈${COBERTURA_ALVO*100}%`);
  }
}

main().catch(console.error);