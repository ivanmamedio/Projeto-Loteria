/**
 * Carregamento lazy de dados JSON com validação completa de estrutura e integridade.
 * D-02: Valida schema, modalidade, sequência de concursos, duplicatas, tamanho, faixa e datas.
 */

export const SCHEMA_VERSION = 1;

export interface LoadResult<T> {
  readonly ok: boolean;
  readonly data?: T;
  readonly error?: string;
}

interface Concurso {
  concurso: number;
  data: string;
  dezenas: number[];
  acumulado?: boolean;
}

interface LoteriaData {
  schemaVersion?: number;
  concursos: Concurso[];
  updatedAt?: string;
  source?: string;
}

const RULES: Record<string, { min: number; max: number; drawSize: number }> = {
  'mega-sena': { min: 1, max: 60, drawSize: 6 },
  lotofacil: { min: 1, max: 25, drawSize: 15 },
  quina: { min: 1, max: 80, drawSize: 5 },
  lotomania: { min: 0, max: 99, drawSize: 20 },
};

function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  if (y === undefined || m === undefined || d === undefined) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function validateConcurso(
  c: unknown,
  rule: { min: number; max: number; drawSize: number },
  index: number,
): string | null {
  if (!c || typeof c !== 'object') return `Concurso ${index}: não é um objeto`;

  const obj = c as Record<string, unknown>;

  // concurso
  if (!Number.isInteger(obj.concurso) || (obj.concurso as number) <= 0) {
    return `Concurso ${index}: concurso inválido`;
  }

  // data
  if (typeof obj.data !== 'string' || !isIsoDate(obj.data as string)) {
    return `Concurso ${index}: data inválida`;
  }

  // dezenas
  const dezenas = obj.dezenas as number[];
  if (!Array.isArray(dezenas) || dezenas.length !== rule.drawSize) {
    return `Concurso ${index}: quantidade de dezenas inválida (esperado ${rule.drawSize}, recebeu ${dezenas?.length})`;
  }

  const set = new Set<number>();
  let sorted = true;
  for (let j = 0; j < dezenas.length; j++) {
    const d = dezenas[j]!;
    if (!Number.isInteger(d)) return `Concurso ${index}: dezena não inteira`;
    // AUD-05: validar faixa de cada dezena
    if (d < rule.min || d > rule.max) {
      return `Concurso ${index}: dezena ${d} fora da faixa [${rule.min}, ${rule.max}]`;
    }
    if (j > 0 && d < dezenas[j - 1]!) {
      sorted = false;
    }
    if (set.has(d)) return `Concurso ${index}: dezena repetida`;
    set.add(d);
  }
  if (!sorted) return `Concurso ${index}: dezenas não ordenadas`;

  return null;
}

export async function loadData<T extends LoteriaData = LoteriaData>(
  url: string,
  modalidade?: string,
): Promise<LoadResult<T>> {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    const json = (await res.json()) as T;

    // AUD-05: validar JSON null antes de acessar propriedades
    if (!json || typeof json !== 'object') {
      return { ok: false, error: 'Resposta JSON inválida.' };
    }

    // Exigir schemaVersion suportada
    if (json.schemaVersion === undefined || json.schemaVersion !== 1) {
      return { ok: false, error: 'Versão de schema incompatível ou ausente.' };
    }

    // Exigir estrutura completa: concursos obrigatório e não vazio
    if (!Array.isArray((json as LoteriaData).concursos)) {
      return { ok: false, error: 'Estrutura inválida: "concursos" obrigatório.' };
    }
    const loteriaData = json as LoteriaData;

    if (loteriaData.concursos.length === 0) {
      return { ok: false, error: 'Array de concursos vazio.' };
    }

    // Validar modalidade se fornecida
    if (modalidade && RULES[modalidade]) {
      const rule = RULES[modalidade];
      let prevConcurso = 0;
      let prevData: Date | null = null;
      const concursoSet = new Set<number>();

      for (let i = 0; i < json.concursos.length; i++) {
        const c = json.concursos[i] as { concurso: number; data: string; dezenas: number[] };
        if (!c) continue;

        const validationError = validateConcurso(c, rule, i);
        if (validationError) return { ok: false, error: validationError };

        // Validações de integridade (concurso, sequência, datas) continuam abaixo

        // sequência de concursos
        const concursoNum = c.concurso;
        if (concursoNum <= 0 || !Number.isInteger(concursoNum)) {
          return { ok: false, error: `Concurso ${i}: número inválido` };
        }
        if (concursoSet.has(concursoNum))
          return { ok: false, error: `Concurso ${concursoNum}: duplicado` };
        concursoSet.add(concursoNum);
        if (prevConcurso > 0 && concursoNum <= prevConcurso) {
          return { ok: false, error: `Concurso ${concursoNum}: fora de ordem` };
        }
        if (prevConcurso > 0 && concursoNum !== prevConcurso + 1) {
          return { ok: false, error: `Lacuna entre concursos ${prevConcurso} e ${concursoNum}` };
        }
        prevConcurso = concursoNum;

        // datas crescentes (permitir mesma data para sorteios no mesmo dia)
        if (!isIsoDate(c.data)) {
          return { ok: false, error: `Concurso ${c.concurso}: data inválida ${c.data}` };
        }
        const dataAtual = new Date(`${c.data}T00:00:00Z`);
        if (prevData && dataAtual < prevData) {
          // AUD-09: datas decrescentes são inconsistência, não aviso silencioso
          return {
            ok: false,
            error: `Concurso ${c.concurso}: data anterior ao concurso precedente`,
          };
        }
        prevData = dataAtual;
      }
    }

    return { ok: true, data: json };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Falha de rede.' };
  }
}
