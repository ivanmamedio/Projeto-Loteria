import { describe, expect, it } from 'vitest';

import { generateGames, parseRequest } from './generate';
import { mulberry32 } from './rng';

describe('generate', () => {
  it('parseRequest validates input', () => {
    expect(() => parseRequest(null)).toThrow();
    expect(() => parseRequest({})).toThrow();
    const request = parseRequest({ modalidade: 'mega-sena', dezenasMarcadas: [1, 2, 3, 4, 5, 6] });
    expect(request.modalidade).toBe('mega-sena');
    expect(request.dezenasMarcadas).toHaveLength(6);
  });

  it('parseRequest rejects invalid dezenas', () => {
    expect(() => parseRequest({ modalidade: 'mega-sena', dezenasMarcadas: [0] })).toThrow();
    expect(() => parseRequest({ modalidade: 'mega-sena', dezenasMarcadas: [] })).toThrow();
  });

  it('generateGames produces requested quantity', () => {
    const request = parseRequest({
      modalidade: 'mega-sena',
      dezenasMarcadas: [1, 2, 3, 4, 5, 6, 7, 8],
    });
    const games = generateGames(request, 2, mulberry32(5));
    expect(games).toHaveLength(2);
    for (const game of games) {
      expect(game.dezenas).toHaveLength(6);
      expect(new Set(game.dezenas).size).toBe(6);
    }
  });

  it('generateGames works with combined strategy (E1+E3+E4) and all options', () => {
    const request = parseRequest({
      modalidade: 'mega-sena',
      dezenasMarcadas: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      opcoes: {
        estrategia: ['E1', 'E3', 'E4'],
        filtros: true,
        diversificar: true,
        evitaCalendario: true,
        janela: 100,
      },
    });
    const games = generateGames(request, 1, mulberry32(42));
    expect(games).toHaveLength(1);
    for (const game of games) {
      expect(game.dezenas).toHaveLength(6);
      expect(new Set(game.dezenas).size).toBe(6);
    }
    expect(games.meta).toBeDefined();
    expect(games.meta.algorithmVersion).toBeDefined();
    expect(typeof games.meta.taxaAceitacao).toBe('number');
  });

  it('generateGames works with Lotofácil combined strategy', () => {
    const request = parseRequest({
      modalidade: 'lotofacil',
      dezenasMarcadas: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
      opcoes: {
        estrategia: ['E1', 'E3', 'E4'],
        filtros: true,
        diversificar: true,
        evitaCalendario: true,
        janela: 100,
      },
    });
    const games = generateGames(request, 1, mulberry32(123));
    expect(games).toHaveLength(1);
    for (const game of games) {
      expect(game.dezenas).toHaveLength(15);
      expect(new Set(game.dezenas).size).toBe(15);
    }
  });

  it('SA pool invariant: pool size mantido durante diversificação', () => {
    // Teste do invariante do pool no Simulated Annealing (B10)
    const request = parseRequest({
      modalidade: 'mega-sena',
      dezenasMarcadas: Array.from({ length: 60 }, (_, i) => i + 1),
      opcoes: {
        estrategia: ['E1', 'E4'],
        filtros: false,
        diversificar: true,
        evitaCalendario: false,
        sa: true,
        janela: 100,
      },
    });

    const q = 8;
    const games = generateGames(request, q, mulberry32(999));

    expect(games).toHaveLength(q);
    expect(games.meta.jogosGerados).toBe(q);
    expect(games.meta.estrategiasAtivas).toContain('E4 (diversificação)');
  });

  // A1: Lotomania deve gerar jogos com 50 dezenas (minDezenas), não 20 (dezenasSorteadas)
  it('generateGames Lotomania usa minDezenas (50) como tamanho padrão', () => {
    const request = parseRequest({
      modalidade: 'lotomania',
      dezenasMarcadas: Array.from({ length: 100 }, (_, i) => i), // 0-99
    });
    const games = generateGames(request, 1, mulberry32(1));
    expect(games).toHaveLength(1);
    for (const game of games) {
      expect(game.dezenas).toHaveLength(50); // minDezenas = 50
      expect(new Set(game.dezenas).size).toBe(50);
    }
    expect(games.meta.tamanhoAposta).toBe(50);
  });

  // A2: Lotomania deve rejeitar dezena 100 (faixa válida 0-99)
  it('parseRequest Lotomania rejeita dezena 100', () => {
    expect(() =>
      parseRequest({
        modalidade: 'lotomania',
        dezenasMarcadas: [0, 1, 2, 99, 100], // 100 é inválido
      }),
    ).toThrow();
  });

  it('parseRequest Lotomania aceita dezenas 0-99', () => {
    // Lotomania requer 50 dezenas, testar com 50 dezenas válidas na faixa 0-99
    const dezenasValidas = Array.from({ length: 50 }, (_, i) => i); // 0-49
    const request = parseRequest({
      modalidade: 'lotomania',
      dezenasMarcadas: dezenasValidas,
    });
    expect(request.dezenasMarcadas).toHaveLength(50);
    expect(request.dezenasMarcadas[0]).toBe(0);
    expect(request.dezenasMarcadas[49]).toBe(49);
  });

  // A2: Mega-Sena deve rejeitar 0 e 61
  it('parseRequest Mega-Sena rejeita 0 e 61', () => {
    expect(() => parseRequest({ modalidade: 'mega-sena', dezenasMarcadas: [0] })).toThrow();
    expect(() => parseRequest({ modalidade: 'mega-sena', dezenasMarcadas: [61] })).toThrow();
  });

  // A2: Lotofácil deve rejeitar 26
  it('parseRequest Lotofácil rejeita 26', () => {
    expect(() => parseRequest({ modalidade: 'lotofacil', dezenasMarcadas: [26] })).toThrow();
  });

  // A2: Quina deve rejeitar 81
  it('parseRequest Quina rejeita 81', () => {
    expect(() => parseRequest({ modalidade: 'quina', dezenasMarcadas: [81] })).toThrow();
  });

  // C-03: E1 deve incluir todo o universo (dezenas com frequência 0 recebem peso válido)
  it('E1 com universo completo: dezenas com frequência 0 recebem peso válido', () => {
    // Mega-Sena: universo 1-60, histórico onde apenas dezenas 1-10 aparecem
    // As dezenas 11-60 têm frequência 0 mas devem receber peso suavizado válido
    const request = parseRequest({
      modalidade: 'mega-sena',
      dezenasMarcadas: Array.from({ length: 60 }, (_, i) => i + 1), // universo completo 1-60
      opcoes: {
        estrategia: 'E1',
        janela: 10, // janela pequena: apenas 10 concursos
        filtros: false,
        diversificar: false,
        evitaCalendario: false,
        concursos: Array.from({ length: 10 }, (_, i) => {
          const base = (i % 10) + 1;
          return Array.from({ length: 6 }, (_, j) => ((base + j - 1) % 10) + 1);
        }),
      },
    });

    const games = generateGames(request, 1, mulberry32(42));

    expect(games).toHaveLength(1);
    expect(games.meta).toBeDefined();
    expect(games.meta.estrategiasAtivas).toContain('E1 (frequência)');
    expect(games.meta.dezenasMarcadas).toBe(60); // universo completo

    // Verificar que o jogo gerado contém dezenas válidas do universo
    const jogo = games[0]!;
    expect(jogo.dezenas).toHaveLength(6);
    expect(new Set(jogo.dezenas).size).toBe(6);
    for (const d of jogo.dezenas) {
      expect(d).toBeGreaterThanOrEqual(1);
      expect(d).toBeLessThanOrEqual(60);
    }
  });

  // C-03: E1 deve funcionar mesmo com histórico vazio (pesos uniformes suavizados)
  it('E1 com histórico vazio: pesos uniformes suavizados para todo universo', () => {
    const request = parseRequest({
      modalidade: 'mega-sena',
      dezenasMarcadas: Array.from({ length: 60 }, (_, i) => i + 1),
      opcoes: {
        estrategia: 'E1',
        janela: 100,
        filtros: false,
        diversificar: false,
        evitaCalendario: false,
        concursos: [],
      },
    });

    const games = generateGames(request, 1, mulberry32(123));

    expect(games).toHaveLength(1);
    expect(games.meta.estrategiasAtivas).toContain('E1 (frequência)');

    // Com histórico vazio, todos devem ter frequência 0 → pesos uniformes (suavizados)
    // O jogo ainda deve ser válido
    const jogo = games[0]!;
    expect(jogo.dezenas).toHaveLength(6);
    expect(new Set(jogo.dezenas).size).toBe(6);
    for (const d of jogo.dezenas) {
      expect(d).toBeGreaterThanOrEqual(1);
      expect(d).toBeLessThanOrEqual(60);
    }
  });

  // Regressão #1 (SUGESTOES_Projeto-Loteria.md): o histórico nunca chega no cálculo.
  // Com a correção, E1 com histórico produz resultado diferente de E0 (mesma seed).
  it('E1 com histórico produz resultado diferente de E0 (mesma seed)', () => {
    const marcadas = Array.from({ length: 60 }, (_, i) => i + 1);
    const HIST: number[][] = Array.from({ length: 50 }, (_, i) => {
      const base = (i % 10) + 1;
      return Array.from({ length: 6 }, (_, j) => ((base + j - 1) % 60) + 1);
    });
    const base = { modalidade: 'mega-sena' as const, dezenasMarcadas: marcadas };
    const e0 = generateGames({ ...base, opcoes: { estrategia: 'e0' } }, 10, 123);
    const e1 = generateGames(
      { ...base, opcoes: { estrategia: 'e1', beta: 1 }, historico: HIST },
      10,
      123,
    );
    expect((e1.meta as { historicoDisponivel?: boolean }).historicoDisponivel).toBe(true);
    expect(e1.games.map((g) => g.dezenas)).not.toEqual(e0.games.map((g) => g.dezenas));
  });

  // Regressão #1: opcoes.concursos (backtest/worker) também alimenta o motor.
  it('opcoes.concursos (backtest/worker) também alimenta o motor', () => {
    const TODAS = Array.from({ length: 60 }, (_, i) => i + 1);
    const HIST: number[][] = Array.from({ length: 30 }, (_, i) => {
      const base = (i % 10) + 1;
      return Array.from({ length: 6 }, (_, j) => ((base + j - 1) % 60) + 1);
    });
    const r = generateGames(
      {
        modalidade: 'mega-sena',
        dezenasMarcadas: TODAS,
        opcoes: { estrategia: 'e1', concursos: HIST },
      },
      3,
      1,
    );
    expect((r.meta as { historicoDisponivel?: boolean }).historicoDisponivel).toBe(true);
  });
});
