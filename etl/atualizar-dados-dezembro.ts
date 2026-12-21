#!/usr/bin/env node
/**
 * Atualiza os CSVs de dados com concursos de dezembro/2026
 * coletados do acheconcursos.com.br e outras fontes.
 *
 * Uso: node etl/atualizar-dados-dezembro.js
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DATA_RAW = join(process.cwd(), 'data', 'raw');

/**
 * Converte um concurso para o formato de linha CSV.
 * Colunas: concurso;data;dezena_1..N;segundo_sorteio;trevos;mes;time;acumulado;
 *          ordem_sorteio;ordem_segundo_sorteio;ordem_trevos;fonte;
 *          premios_json;rateio_estado;rateio_fonte;rateio_consultado_em;
 *          rateio_observacao;ordem_fonte;ordem_consultada_em
 */
function linhaCsv(
  concurso: number,
  data: string,
  dezenas: number[],
  acumulado = 'não',
  fonte = 'acheconcursos.com.br',
): string {
  const dezenasStr = dezenas.map((d) => `"${d}"`).join(';');
  const ordemSorteio = `"${dezenas.join(' ')}"`;
  const now = new Date().toISOString();
  const premiosJson = '[]';
  return [
    `"${concurso}"`,
    `"${data}"`,
    dezenasStr,
    '""', // segundo_sorteio
    '""', // trevos
    '""', // mes
    '""', // time
    `"${acumulado}"`,
    ordemSorteio,
    '""', // ordem_segundo_sorteio
    '""', // ordem_trevos
    `"${fonte}"`,
    `"${premiosJson}"`,
    '""', // rateio_estado
    `"${fonte}"`,
    `"${now}"`,
    '""', // rateio_observacao
    `"${fonte}"`,
    `"${now}"`,
  ].join(';');
}

/**
 * Lê o CSV existente e retorna as linhas (cabeçalho + dados).
 */
function lerCsv(caminho: string): string[] {
  const conteudo = readFileSync(caminho, 'utf8');
  return conteudo.split('\n').filter((l) => l.trim().length > 0);
}

/**
 * Escreve o CSV com o cabeçalho seguido das novas linhas (no topo, ordem decrescente)
 * e depois as linhas antigas.
 */
function escreverCsv(
  caminho: string,
  cabecalho: string,
  novasLinhas: string[],
  linhasAntigas: string[],
): void {
  const todas = `${[cabecalho, ...novasLinhas, ...linhasAntigas].join('\n')}\n`;
  writeFileSync(caminho, todas, 'utf8');
  console.log(
    `  ✅ ${caminho.split('/').pop()!}: ${novasLinhas.length} novo(s) concurso(s) adicionado(s)`,
  );
}

// ─── Mega-Sena ────────────────────────────────────────────────────────
const megaSenaNovos = [
  { concurso: 3099, data: '2026-12-15', dezenas: [28, 30, 33, 43, 51, 57] },
  { concurso: 3098, data: '2026-12-13', dezenas: [14, 16, 25, 33, 34, 35] },
  { concurso: 3097, data: '2026-12-10', dezenas: [8, 12, 33, 37, 39, 60] },
  { concurso: 3096, data: '2026-12-08', dezenas: [28, 30, 36, 44, 53, 59] },
  { concurso: 3095, data: '2026-12-06', dezenas: [33, 36, 44, 46, 47, 60] },
  { concurso: 3094, data: '2026-12-03', dezenas: [1, 9, 17, 22, 28, 53] },
  { concurso: 3093, data: '2026-12-01', dezenas: [9, 11, 20, 32, 40, 49] },
  { concurso: 3092, data: '2026-11-29', dezenas: [3, 29, 30, 39, 44, 51] },
];

// ─── Lotofácil ────────────────────────────────────────────────────────
const lotofacilNovos = [
  {
    concurso: 3859,
    data: '2026-12-19',
    dezenas: [2, 3, 4, 6, 8, 10, 14, 17, 18, 19, 20, 21, 22, 23, 25],
  },
  {
    concurso: 3858,
    data: '2026-12-18',
    dezenas: [2, 5, 6, 9, 11, 12, 13, 16, 17, 18, 21, 22, 23, 24, 25],
  },
  {
    concurso: 3857,
    data: '2026-12-17',
    dezenas: [1, 2, 4, 5, 6, 8, 9, 12, 14, 15, 17, 18, 19, 22, 25],
  },
  {
    concurso: 3856,
    data: '2026-12-16',
    dezenas: [1, 2, 3, 4, 5, 7, 8, 10, 11, 15, 19, 20, 22, 24, 25],
  },
  {
    concurso: 3855,
    data: '2026-12-15',
    dezenas: [2, 5, 8, 10, 12, 14, 15, 16, 18, 19, 20, 21, 22, 23, 25],
  },
  {
    concurso: 3854,
    data: '2026-12-14',
    dezenas: [1, 3, 4, 6, 8, 10, 13, 14, 18, 19, 21, 22, 23, 24, 25],
  },
  {
    concurso: 3853,
    data: '2026-12-13',
    dezenas: [1, 2, 4, 5, 7, 9, 11, 14, 16, 17, 18, 20, 21, 23, 24],
  },
  {
    concurso: 3852,
    data: '2026-12-11',
    dezenas: [5, 6, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 22, 23],
  },
  {
    concurso: 3851,
    data: '2026-12-10',
    dezenas: [1, 5, 8, 10, 11, 13, 14, 16, 18, 19, 20, 21, 22, 23, 24],
  },
  {
    concurso: 3850,
    data: '2026-12-09',
    dezenas: [1, 4, 5, 7, 8, 9, 12, 13, 14, 15, 16, 17, 19, 20, 24],
  },
  {
    concurso: 3849,
    data: '2026-12-08',
    dezenas: [1, 2, 5, 8, 10, 11, 12, 14, 15, 16, 18, 19, 20, 21, 23],
  },
  {
    concurso: 3848,
    data: '2026-12-07',
    dezenas: [3, 4, 5, 6, 7, 8, 10, 13, 14, 16, 17, 19, 22, 23, 25],
  },
  {
    concurso: 3847,
    data: '2026-12-06',
    dezenas: [1, 2, 5, 8, 9, 11, 13, 14, 15, 16, 17, 18, 20, 23, 24],
  },
  {
    concurso: 3846,
    data: '2026-12-04',
    dezenas: [1, 2, 6, 8, 10, 11, 12, 15, 16, 17, 20, 21, 22, 23, 24],
  },
  {
    concurso: 3845,
    data: '2026-12-03',
    dezenas: [2, 3, 4, 5, 6, 7, 8, 11, 13, 14, 17, 20, 21, 23, 25],
  },
  {
    concurso: 3844,
    data: '2026-12-02',
    dezenas: [3, 4, 5, 6, 7, 9, 10, 12, 13, 15, 18, 21, 22, 23, 24],
  },
  {
    concurso: 3843,
    data: '2026-12-01',
    dezenas: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 16, 21, 24, 25],
  },
  {
    concurso: 3842,
    data: '2026-11-30',
    dezenas: [3, 4, 6, 8, 9, 10, 12, 13, 14, 15, 18, 20, 21, 23, 24],
  },
  {
    concurso: 3841,
    data: '2026-11-29',
    dezenas: [3, 4, 5, 8, 10, 12, 13, 14, 16, 17, 18, 21, 22, 23, 25],
  },
];

// ─── Quina ────────────────────────────────────────────────────────────
const quinaNovos = [
  { concurso: 7191, data: '2026-12-19', dezenas: [4, 24, 45, 54, 66] },
  { concurso: 7190, data: '2026-12-18', dezenas: [24, 38, 60, 65, 67] },
  { concurso: 7189, data: '2026-12-17', dezenas: [21, 33, 38, 64, 75] },
  { concurso: 7188, data: '2026-12-16', dezenas: [1, 2, 14, 27, 50] },
  { concurso: 7187, data: '2026-12-15', dezenas: [15, 19, 44, 52, 53] },
  { concurso: 7186, data: '2026-12-14', dezenas: [22, 23, 39, 41, 72] },
  { concurso: 7185, data: '2026-12-13', dezenas: [13, 18, 66, 76, 78] },
  { concurso: 7184, data: '2026-12-11', dezenas: [3, 27, 36, 42, 79] },
  { concurso: 7183, data: '2026-12-10', dezenas: [24, 35, 40, 50, 71] },
  { concurso: 7182, data: '2026-12-09', dezenas: [2, 6, 16, 18, 29] },
  { concurso: 7181, data: '2026-12-08', dezenas: [19, 49, 61, 63, 76] },
  { concurso: 7180, data: '2026-12-07', dezenas: [15, 23, 29, 30, 74] },
  { concurso: 7179, data: '2026-12-06', dezenas: [16, 19, 20, 35, 68] },
  { concurso: 7178, data: '2026-12-04', dezenas: [20, 23, 26, 48, 79] },
  { concurso: 7177, data: '2026-12-03', dezenas: [34, 49, 50, 59, 71] },
  { concurso: 7176, data: '2026-12-02', dezenas: [5, 14, 30, 37, 61] },
  { concurso: 7175, data: '2026-12-01', dezenas: [34, 49, 50, 59, 71] },
  { concurso: 7174, data: '2026-11-30', dezenas: [2, 31, 33, 35, 76] },
  { concurso: 7173, data: '2026-11-29', dezenas: [1, 20, 48, 54, 63] },
];

// ─── Lotomania ────────────────────────────────────────────────────────
const lotomaniaNovos = [
  {
    concurso: 3013,
    data: '2026-12-18',
    dezenas: [4, 6, 18, 19, 20, 21, 23, 30, 32, 36, 42, 44, 47, 55, 62, 70, 76, 78, 84, 90],
  },
  {
    concurso: 3012,
    data: '2026-12-16',
    dezenas: [4, 7, 15, 17, 19, 27, 29, 31, 32, 39, 43, 44, 47, 48, 55, 63, 79, 86, 96, 99],
  },
  {
    concurso: 3011,
    data: '2026-12-14',
    dezenas: [0, 3, 7, 13, 14, 18, 34, 42, 43, 49, 53, 54, 57, 60, 64, 87, 92, 93, 95, 96],
  },
  {
    concurso: 3010,
    data: '2026-12-11',
    dezenas: [6, 8, 10, 11, 12, 14, 20, 26, 28, 37, 51, 54, 56, 57, 68, 74, 84, 85, 91, 99],
  },
  {
    concurso: 3009,
    data: '2026-12-09',
    dezenas: [0, 2, 11, 12, 14, 19, 20, 30, 34, 38, 50, 56, 62, 65, 66, 68, 70, 72, 89, 96],
  },
  {
    concurso: 3008,
    data: '2026-12-07',
    dezenas: [4, 7, 9, 18, 32, 34, 37, 39, 53, 60, 61, 62, 64, 68, 69, 79, 86, 95, 96, 99],
  },
  {
    concurso: 3007,
    data: '2026-12-04',
    dezenas: [2, 7, 10, 12, 16, 22, 29, 38, 40, 54, 58, 61, 67, 78, 80, 88, 90, 93, 95, 99],
  },
  {
    concurso: 3006,
    data: '2026-12-02',
    dezenas: [1, 2, 7, 12, 13, 14, 20, 21, 28, 38, 50, 59, 62, 65, 81, 83, 84, 86, 91, 97],
  },
  {
    concurso: 3005,
    data: '2026-11-30',
    dezenas: [5, 8, 15, 16, 19, 30, 34, 45, 46, 52, 57, 58, 74, 75, 80, 84, 85, 92, 93, 96],
  },
];

const MODALIDADES: Array<{
  nome: string;
  arquivo: string;
  novos: Array<{ concurso: number; data: string; dezenas: number[] }>;
}> = [
  { nome: 'Mega-Sena', arquivo: 'mega-sena.csv', novos: megaSenaNovos },
  { nome: 'Lotofácil', arquivo: 'lotofacil.csv', novos: lotofacilNovos },
  { nome: 'Quina', arquivo: 'quina.csv', novos: quinaNovos },
  { nome: 'Lotomania', arquivo: 'lotomania.csv', novos: lotomaniaNovos },
];

for (const { arquivo, novos } of MODALIDADES) {
  const caminho = join(DATA_RAW, arquivo);
  if (!existsSync(caminho)) {
    console.log(`❌ ${arquivo}: não encontrado`);
    continue;
  }

  const linhas = lerCsv(caminho);
  const cabecalho = linhas[0]!;
  const linhasAntigas = linhas.slice(1);

  // Verificar se já existe algum concurso novo (evitar duplicatas)
  const concursosExistentes = new Set(
    linhasAntigas
      .map((l) => {
        const m = l.match(/^"(\d+)"/);
        return m ? Number(m[1]) : null;
      })
      .filter((n) => n !== null),
  );

  const novosUnicos = novos.filter((n) => !concursosExistentes.has(n.concurso));

  if (novosUnicos.length === 0) {
    console.log(`  ℹ️  ${arquivo}: sem concursos novos para adicionar`);
    continue;
  }

  const novasLinhas = novosUnicos.map((n) => linhaCsv(n.concurso, n.data, n.dezenas));

  escreverCsv(caminho, cabecalho, novasLinhas, linhasAntigas);
}

// ─── Também sincronizar para public/data/raw ─────────────────────────
const PUBLIC_RAW = join(process.cwd(), 'public', 'data', 'raw');
for (const { arquivo, novos } of MODALIDADES) {
  const caminho = join(PUBLIC_RAW, arquivo);
  if (!existsSync(caminho)) continue;

  const linhas = lerCsv(caminho);
  const cabecalho = linhas[0]!;
  const linhasAntigas = linhas.slice(1);

  const concursosExistentes = new Set(
    linhasAntigas
      .map((l) => {
        const m = l.match(/^"(\d+)"/);
        return m ? Number(m[1]) : null;
      })
      .filter((n) => n !== null),
  );

  const novosUnicos = novos.filter((n) => !concursosExistentes.has(n.concurso));

  if (novosUnicos.length === 0) continue;

  const novasLinhas = novosUnicos.map((n) => linhaCsv(n.concurso, n.data, n.dezenas));

  escreverCsv(caminho, cabecalho, novasLinhas, linhasAntigas);
}

console.log('\n✅ CSVs atualizados. Agora rode: npm run data:import && npm run data:check');
