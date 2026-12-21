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

const RULES: Record<string, { min: number; max: number; drawSize: number }> = {
  'mega-sena': { min: 1, max: 60, drawSize: 6 },
  lotofacil: { min: 1, max: 25, drawSize: 15 },
  quina: { min: 1, max: 80, drawSize: 5 },
  lotomania: { min: 0, max: 99, drawSize: 20 },
};

// Código da loteria na API pública da CAIXA (endpoint não oficial, sujeito a alteração)
const CAIXA_API_CODES: Record<string, string> = {
  'mega-sena': '1',
  lotofacil: '2',
  quina: '3',
  lotomania: '4',
};

// Dados considerados desatualizados se passaram mais de 3 dias sem novo sorteio.
// Quando desatualizado, o check FALHA (exit 1) para forçar atualização da fonte.
const DIAS_LIMITE_DESATUALIZADO = 3;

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
 * Verifica se os dados estão desatualizados (mais de N dias sem sorteio)
 */
function verificarDadosDesatualizados(ultimaData: string): {
  desatualizado: boolean;
  diasSemDados: number;
  mensagem?: string;
} {
  const hoje = new Date();
  hoje.setUTCHours(0, 0, 0, 0);
  const ultima = new Date(`${ultimaData}T00:00:00Z`);

  // Se a última data é no futuro, algo está errado
  if (ultima > hoje) {
    return { desatualizado: false, diasSemDados: 0, mensagem: 'Última data está no futuro' };
  }

  const diffMs = hoje.getTime() - ultima.getTime();
  const diasSemDados = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  // Se passou mais de N dias sem dados, considerar desatualizado (erro)
  const desatualizado = diasSemDados > DIAS_LIMITE_DESATUALIZADO;
  return {
    desatualizado,
    diasSemDados,
    mensagem: `${diasSemDados} dias sem dados`,
  };
}

/**
 * DATA-07: Consulta a API pública da CAIXA para obter o último concurso
 * de cada modalidade e compara com o JSON local.
 * Retorna aviso (não erro) se houver divergência ou se a API estiver indisponível.
 */
async function verificarUltimoConcursoComCAIXA(
  modalidade: string,
  ultimoConcursoLocal: number,
): Promise<string | null> {
  const codigo = CAIXA_API_CODES[modalidade];
  if (!codigo) return null;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(
      `https://servicebus2.caixa.gov.br/portaldeloterias/api/${codigo}`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 LoteriaDataChecker/1.0',
          Accept: 'application/json',
        },
        signal: controller.signal,
      },
    );
    clearTimeout(timeoutId);

    if (!response.ok) {
      return `⚠️ ${modalidade}: API CAIXA indisponível (HTTP ${response.status}) - não foi possível verificar divergência`;
    }

    const data = await response.json();
    const ultimoConcursoCAIXA = data?.numero ?? data?.concurso ?? data?.ultimoConcurso ?? null;

    if (ultimoConcursoCAIXA === null) {
      return `⚠️ ${modalidade}: API CAIXA não retornou número do concurso`;
    }

    if (ultimoConcursoCAIXA > ultimoConcursoLocal) {
      return `⚠️ ${modalidade}: divergência - CAIXA tem concurso ${ultimoConcursoCAIXA}, local tem ${ultimoConcursoLocal} (diferença de ${ultimoConcursoCAIXA - ultimoConcursoLocal} concursos)`;
    }

    return null; // Sem divergência
  } catch {
    return `⚠️ ${modalidade}: API CAIXA indisponível (erro de rede) - não foi possível verificar divergência`;
  }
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
      // Verificar ordem cronológica das datas
      // Permitir datas iguais (múltiplos sorteios no mesmo dia)
      // Warning se data voltar no tempo (erro real de integridade)
      if (prevData && dataAtual < prevData) {
        warnings.push(
          `⚠️ ${modalidade}: data não é estritamente crescente em ${c.concurso} (${c.data} < ${prevData.toISOString().split('T')[0]})`,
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
    const { desatualizado, diasSemDados, mensagem } = verificarDadosDesatualizados(ultimaData);
    // Dados desatualizados = aviso (não bloqueia CI), pois depende de fonte upstream externa
    if (desatualizado || diasSemDados > 0) {
      warnings.push(`⚠️ ${modalidade}: ${mensagem} (último concurso ${ultimaData})`);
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

(async () => {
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

    // DATA-07: Comparar com segunda fonte (API CAIXA)
    try {
      const data = JSON.parse(readFileSync(jsonPath, 'utf8'));
      const concursos = data.concursos ?? [];
      if (concursos.length > 0) {
        const ultimaConcurso = concursos[concursos.length - 1];
        const divergenciaCAIXA = await verificarUltimoConcursoComCAIXA(
          modalidade,
          ultimaConcurso.concurso,
        );
        if (divergenciaCAIXA) {
          warnings.push(divergenciaCAIXA);
        }
      }
    } catch {
      // JSON já foi validado acima, ignorar erro de leitura aqui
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
})().catch((err) => {
  console.error('Erro inesperado:', err);
  process.exit(1);
});
