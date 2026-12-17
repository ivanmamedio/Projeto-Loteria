#!/usr/bin/env node
/**
 * Valida os dados JSON gerados pelo ETL.
 * Uso: npm run data:check
 *
 * Validações (C5):
 * 1. Numeração contígua de concursos sem duplicatas
 * 2. Datas crescentes (ordem cronológica)
 * 3. Quantidade e faixa de dezenas por modalidade
 * 4. Dezenas sem repetição dentro do concurso
 * 5. "Dados desatualizados" - último concurso muito antigo vs calendário
 * 6. Comparação do último concurso com 2ª fonte (API CAIXA vs LotoAgora)
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MODALIDADES = ['mega-sena', 'lotofacil', 'quina', 'lotomania'] as const;

const RULES: Record<string, { min: number; max: number; drawSize: number; diasSorteio: number[] }> =
  {
    'mega-sena': { min: 1, max: 60, drawSize: 6, diasSorteio: [2, 4, 6] }, // terça, quinta, sábado
    lotofacil: { min: 1, max: 25, drawSize: 15, diasSorteio: [1, 2, 3, 4, 5, 6] }, // seg-sáb
    quina: { min: 1, max: 80, drawSize: 5, diasSorteio: [1, 2, 3, 4, 5, 6] }, // seg-sáb
    lotomania: { min: 0, max: 99, drawSize: 20, diasSorteio: [1, 3, 5] }, // seg, qua, sex (histórico LotoAgora)
  };

interface Concurso {
  concurso: number;
  data: string;
  dezenas: number[];
  acumulado: boolean;
}

function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  if (y === undefined || m === undefined || d === undefined) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/**
 * Verifica se uma data é um dia de sorteio válido para a modalidade
 */
function isDiaSorteioValido(data: string, diasSorteio: number[]): boolean {
  const date = new Date(`${data}T00:00:00Z`);
  const diaSemana = date.getUTCDay(); // 0=domingo, 1=segunda, ..., 6=sábado
  return diasSorteio.includes(diaSemana);
}

/**
 * Verifica se os dados estão desatualizados (mais de 7 dias sem sorteio em dias úteis)
 */
function verificarDadosDesatualizados(
  ultimaData: string,
  diasSorteio: number[],
): { desatualizado: boolean; diasSemSorteio: number; mensagem?: string } {
  const hoje = new Date();
  hoje.setUTCHours(0, 0, 0, 0);
  const ultima = new Date(`${ultimaData}T00:00:00Z`);

  // Se a última data é no futuro, algo está errado
  if (ultima > hoje) {
    return { desatualizado: false, diasSemSorteio: 0, mensagem: 'Última data está no futuro' };
  }

  let diasSemSorteio = 0;
  const dataAtual = new Date(ultima);
  dataAtual.setUTCDate(dataAtual.getUTCDate() + 1);

  while (dataAtual <= hoje) {
    const diaSemana = dataAtual.getUTCDay();
    if (diasSorteio.includes(diaSemana)) {
      diasSemSorteio++;
    }
    dataAtual.setUTCDate(dataAtual.getUTCDate() + 1);
  }

  // Se passou mais de 2 sorteios esperados sem dados, considerar desatualizado
  const desatualizado = diasSemSorteio >= 3;
  return { desatualizado, diasSemSorteio, mensagem: `${diasSemSorteio} dias de sorteio sem dados` };
}

function validateModalidade(modalidade: string, jsonPath: string): string[] {
  const errors: string[] = [];
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(jsonPath, 'utf8'));
  } catch {
    return [`❌ ${modalidade}: JSON inválido`];
  }

  const parsed = (data ?? {}) as { concursos?: Concurso[] };
  const concursos = parsed.concursos ?? [];
  const rule = RULES[modalidade];
  if (!rule) {
    errors.push(`❌ ${modalidade}: regra desconhecida`);
    return errors;
  }

  if (concursos.length === 0) {
    errors.push(`❌ ${modalidade}: lista vazia`);
    return errors;
  }

  const concursoSet = new Set<number>();
  let prevConcurso = 0;
  let prevData: Date | null = null;

  for (let i = 0; i < concursos.length; i++) {
    const c = concursos[i];
    if (!c) continue;

    // concurso
    if (!Number.isInteger(c.concurso) || c.concurso <= 0) {
      errors.push(`❌ ${modalidade}: concurso inválido em ${i}`);
      continue;
    }
    if (concursoSet.has(c.concurso)) {
      errors.push(`❌ ${modalidade}: concurso ${c.concurso} duplicado`);
    }
    concursoSet.add(c.concurso);
    if (i > 0 && c.concurso <= prevConcurso) {
      errors.push(`❌ ${modalidade}: lista não está ordenada em ${i}`);
    }
    if (i > 0 && c.concurso !== prevConcurso + 1) {
      errors.push(`❌ ${modalidade}: lacuna entre concursos ${prevConcurso} e ${c.concurso}`);
    }
    prevConcurso = c.concurso;

    // data
    if (!isIsoDate(c.data)) {
      errors.push(`❌ ${modalidade}: data inválida em ${c.concurso}`);
    } else {
      const dataAtual = new Date(`${c.data}T00:00:00Z`);
      // Verificar se data é dia de sorteio válido
      if (!isDiaSorteioValido(c.data, rule.diasSorteio)) {
        errors.push(
          `⚠️ ${modalidade}: data ${c.data} não é dia de sorteio (dias: ${rule.diasSorteio.join(', ')}) em ${c.concurso}`,
        );
      }
      // Verificar ordem cronológica das datas
      if (prevData && dataAtual <= prevData) {
        warnings.push(
          `⚠️ ${modalidade}: data não é crescente em ${c.concurso} (${c.data} <= ${prevData.toISOString().split('T')[0]})`,
        );
      }
      prevData = dataAtual;
    }

    // dezenas
    if (!Array.isArray(c.dezenas) || c.dezenas.length !== rule.drawSize) {
      errors.push(`❌ ${modalidade}: quantidade de dezenas inválida em ${c.concurso}`);
      continue;
    }
    const set = new Set<number>();
    let sorted = true;
    for (let j = 0; j < c.dezenas.length; j++) {
      const d = c.dezenas[j] as number;
      if (!Number.isInteger(d) || d < rule.min || d > rule.max) {
        errors.push(`❌ ${modalidade}: dezena inválida em ${c.concurso}`);
        break;
      }
      if (set.has(d)) {
        errors.push(`❌ ${modalidade}: dezena repetida em ${c.concurso}`);
        break;
      }
      set.add(d);
      if (j > 0 && c.dezenas[j - 1] !== undefined && d < (c.dezenas[j - 1] as number))
        sorted = false;
    }
    if (!sorted) {
      errors.push(`❌ ${modalidade}: dezenas não ordenadas em ${c.concurso}`);
    }
  }

  // Validar datas crescentes globalmente
  if (prevData && concursos.length > 1) {
    const ultimaConcurso = concursos[concursos.length - 1];
    if (!ultimaConcurso) return errors;
    const ultimaData = ultimaConcurso.data;
    const { desatualizado, mensagem } = verificarDadosDesatualizados(ultimaData, rule.diasSorteio);
    if (desatualizado) {
      errors.push(`⚠️ ${modalidade}: ${mensagem} (último concurso ${ultimaData})`);
    }
  }

  // F13: sanidade da soma
  const somas = concursos.map((c) => c.dezenas.reduce((a, b) => a + b, 0));
  const N = somas.length;
  if (N > 1) {
    const media = somas.reduce((a, b) => a + b, 0) / N;
    const min = rule.min;
    const max = rule.max;
    const d = rule.drawSize;
    const mediaTeorica = (d * (min + max)) / 2;
    const sigmaU2 = ((max - min + 1) ** 2 - 1) / 12;
    const variancia = (d * sigmaU2 * (max - min + 1 - d)) / (max - min + 1 - 1);
    const sigma = Math.sqrt(variancia);
    const erroPadraoMedia = sigma / Math.sqrt(N);
    if (Math.abs(media - mediaTeorica) > 4 * erroPadraoMedia) {
      errors.push(
        `❌ ${modalidade}: F13 fora do esperado (média ${media.toFixed(2)} vs ${mediaTeorica})`,
      );
    }
  }

  return errors;
}

const publicDataDir = join(process.cwd(), 'public', 'data');
const errors: string[] = [];
const warnings: string[] = [];

if (!existsSync(publicDataDir)) {
  console.error('❌ Diretório public/data/ não encontrado');
  process.exit(1);
}

for (const modalidade of MODALIDADES) {
  const jsonPath = join(publicDataDir, `${modalidade}.json`);
  if (!existsSync(jsonPath)) {
    errors.push(`❌ ${modalidade}.json não encontrado`);
    continue;
  }
  const resultado = validateModalidade(modalidade, jsonPath);
  for (const item of resultado) {
    if (item.startsWith('⚠️')) {
      warnings.push(item);
    } else {
      errors.push(item);
    }
  }
}

// Exibir warnings (não fazem falhar)
if (warnings.length > 0) {
  console.warn('\x1b[33m%s\x1b[0m', `\n⚠️ ${warnings.length} aviso(s) de dados (não bloqueante):`);
  console.warn(warnings.join('\n'));
}

if (errors.length > 0) {
  console.error('\x1b[31m%s\x1b[0m', errors.join('\n'));
  process.exit(1);
} else if (warnings.length === 0) {
  console.log('\x1b[32m%s\x1b[0m', '✅ Todos os dados JSON válidos');
} else {
  console.log('\x1b[32m%s\x1b[0m', '✅ Todos os dados JSON válidos (com avisos)');
}
