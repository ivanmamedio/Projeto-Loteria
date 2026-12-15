/**
 * Módulo para carregar estatísticas do Hero no client-side.
 * Busca dados dos JSONs públicos e atualiza o DOM.
 */

import { getClientBaseUrl } from '../utils/base-url';

export interface HeroStats {
  concursos: number;
  atualizado: string;
  ultimosConcurso: Record<string, { numero: number; data: string }>;
}

/**
 * Formata data ISO (YYYY-MM-DD) para DD/MM/YYYY
 */
export function formatarDataBR(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return '—';
  return `${d.toString().padStart(2, '0')}/${m.toString().padStart(2, '0')}/${y}`;
}

/**
 * Carrega estatísticas agregadas de todas as modalidades.
 * Usado no Hero da página inicial.
 */
export async function carregarStatsHero(): Promise<HeroStats> {
  const basePath = getClientBaseUrl();
  const modalidades = ['mega-sena', 'lotofacil', 'quina', 'lotomania'] as const;

  let totalConcursos = 0;
  const datasAtualizacao: Date[] = [];
  const ultimosConcurso: Record<string, { numero: number; data: string }> = {};

  for (const mod of modalidades) {
    try {
      const res = await fetch(`${basePath}/data/${mod}.json`);
      if (!res.ok) continue;
      const data = await res.json();
      if (data?.concursos?.length) {
        totalConcursos += data.concursos.length;
      }
      if (data?.updatedAt) {
        datasAtualizacao.push(new Date(data.updatedAt));
      }
      // Capturar último concurso e data de cada modalidade
      if (data?.ultimoConcurso && data?.ultimaData) {
        ultimosConcurso[mod] = {
          numero: data.ultimoConcurso,
          data: data.ultimaData,
        };
      }
    } catch {
      // Silencioso: se falhar, usa fallback
    }
  }

  // Data mais recente entre todas as modalidades
  let atualizado = '—';
  if (datasAtualizacao.length > 0) {
    const maisRecente = new Date(Math.max(...datasAtualizacao.map((d) => d.getTime())));
    const isoDate = maisRecente.toISOString().split('T')[0] ?? '';
    atualizado = formatarDataBR(isoDate);
  }

  return { concursos: totalConcursos, atualizado, ultimosConcurso };
}

/**
 * Atualiza os elementos do DOM com as stats carregadas.
 * Deve ser chamado após o DOM estar pronto.
 */
export async function atualizarHeroStats(): Promise<void> {
  const statConcursos = document.getElementById('stat-concursos');
  const statAtualizado = document.getElementById('stat-atualizado');

  if (!statConcursos && !statAtualizado) return;

  try {
    const stats = await carregarStatsHero();

    if (statConcursos) {
      statConcursos.textContent = stats.concursos.toLocaleString('pt-BR');
    }
    if (statAtualizado) {
      statAtualizado.textContent =
        stats.atualizado === '—'
          ? 'Atualizado após cada sorteio'
          : `Atualizado em ${stats.atualizado}`;
    }
  } catch {
    // Fallback silencioso: mantém textos originais
    if (statConcursos) statConcursos.textContent = '—';
    if (statAtualizado) statAtualizado.textContent = 'Atualizado após cada sorteio';
  }
}
