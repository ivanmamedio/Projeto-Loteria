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
  _rule: { min: number; max: number; drawSize: number },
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
  if (!Array.isArray(dezenas) || dezenas.length !== 6) {
    return `Concurso ${index}: quantidade de dezenas inválida (esperado 6, recebeu ${dezenas?.length})`;
  }

  const set = new Set<number>();
  let sorted = true;
  for (let j = 0; j < dezenas.length; j++) {
    const d = dezenas[j]!;
    if (!Number.isInteger(d)) return `Concurso ${index}: dezena não inteira`;
    if (j > 0 && d < dezenas[j - 1]!) {
      sorted = false;
    }
    if (set.has(d)) return `Concurso ${index}: dezena repetida`;
    set.add(d);
  }
  if (!sorted) return `Concurso ${index}: dezenas não ordenadas`;

  // faixa e faixa específica por modalidade (será validado separadamente)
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

    // Backward compatibility: if schemaVersion is missing, assume v1
    if (json.schemaVersion !== undefined && json.schemaVersion !== 1) {
      return { ok: false, error: 'Versão de schema incompatível.' };
    }

    // Validar estrutura básica apenas se parece com dados de loteria (tem concursos)
    if (json && typeof json === 'object' && Array.isArray((json as LoteriaData).concursos)) {
      const loteriaData = json as LoteriaData;

      if (!Array.isArray(loteriaData.concursos) || loteriaData.concursos.length === 0) {
        return { ok: false, error: 'Array de concursos ausente ou vazio' };
      }

      // Validar modalidade se fornecida
      if (modalidade && RULES[modalidade]) {
        let prevConcurso = 0;
        let prevData: Date | null = null;
        const concursoSet = new Set<number>();

        for (let i = 0; i < json.concursos.length; i++) {
          const c = json.concursos[i] as { concurso: number; data: string; dezenas: number[] };
          if (!c) continue;

          const validationError = validateConcurso(c, { min: 1, max: 99, drawSize: 6 }, i);
          if (validationError) return { ok: false, error: validationError };

          // concurso específico da modalidade
          if (modalidade === 'mega-sena') {
            if (c.concurso <= 0 || c.dezenas.length !== 6) {
              return { ok: false, error: `Concurso ${i}: formato Mega-Sena inválido` };
            }
          } else if (modalidade === 'lotofacil') {
            if (c.dezenas.length !== 15) {
              return { ok: false, error: `Concurso ${i}: formato Lotofácil inválido` };
            }
          } else if (modalidade === 'quina') {
            if (c.dezenas.length !== 5) {
              return { ok: false, error: `Concurso ${i}: formato Quina inválido` };
            }
          } else if (modalidade === 'lotomania') {
            if (c.dezenas.length !== 50) {
              return { ok: false, error: `Concurso ${i}: formato Lotomania inválido` };
            }
          }

          // faixa de dezenas por modalidade
          const min = modalidade === 'lotomania' ? 0 : 1;
          const max =
            modalidade === 'mega-sena'
              ? 60
              : modalidade === 'lotofacil'
                ? 25
                : modalidade === 'quina'
                  ? 80
                  : 99;
          for (const d of c.dezenas) {
            if (d < min || d > max) {
              return {
                ok: false,
                error: `Concurso ${i}: dezena ${d} fora da faixa [${min}, ${max}]`,
              };
            }
          }

          // duplicatas e ordenação
          const dezenas = c.dezenas;
          const set = new Set<number>(dezenas);
          if (set.size !== dezenas.length) {
            return { ok: false, error: `Concurso ${i}: dezenas duplicadas` };
          }
          for (let j = 1; j < dezenas.length; j++) {
            if (dezenas[j]! <= dezenas[j - 1]!) {
              return { ok: false, error: `Concurso ${c.concurso}: dezenas não ordenadas` };
            }
          }

          // sequência de concursos
          const concursoNum = c.concurso;
          if (concursoNum <= 0 || !Number.isInteger(concursoNum)) {
            return { ok: false, error: `Concurso ${i}: número inválido` };
          }
          if (concursoNum in concursoSet)
            return { ok: false, error: `Concurso ${concursoNum}: duplicado` };
          concursoSet.add(concursoNum);
          if (prevConcurso > 0 && concursoNum <= prevConcurso) {
            return { ok: false, error: `Concurso ${concursoNum}: fora de ordem` };
          }
          if (prevConcurso > 0 && concursoNum !== prevConcurso + 1) {
            return { ok: false, error: `Lacuna entre concursos ${prevConcurso} e ${concursoNum}` };
          }
          prevConcurso = concursoNum;

          // datas crescentes
          if (!isIsoDate(c.data)) {
            return { ok: false, error: `Concurso ${c.concurso}: data inválida ${c.data}` };
          }
          const dataAtual = new Date(`${c.data}T00:00:00Z`);
          if (prevData && dataAtual <= prevData) {
            return { ok: false, error: `Concurso ${c.concurso}: data não crescente` };
          }
          prevData = dataAtual;
        }
      }
    }

    return { ok: true, data: json };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Falha de rede.' };
  }
}
