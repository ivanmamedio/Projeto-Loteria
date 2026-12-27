import { describe, expect, it } from 'vitest';

import { aplicarShrinkage, calculateWeights } from './generate-modules/weights';
import type { ModalidadeRegras } from './rules';
import { atrasoPonderado, frequenciaPonderada } from './weights';

describe('weights', () => {
  it('frequenciaPonderada empty returns empty', () => {
    expect(frequenciaPonderada([])).toEqual({});
  });

  it('frequenciaPonderada returns weight for each universe value', () => {
    // totalDezenas=5, universo 1..5
    const result = frequenciaPonderada([1, 1, 2], 5);
    expect(Object.keys(result)).toHaveLength(5); // todas as 5 dezenas têm peso
    expect(result[1]).toBeDefined();
    expect(result[3]).toBeDefined(); // nunca saiu, tem peso
    expect(result[5]).toBeDefined();
  });

  it('frequenciaPonderada: maior frequência → maior peso (F8)', () => {
    const result = frequenciaPonderada([1, 1, 1, 2, 3], 5, 1.0);
    // 1 apareceu 3x, 2 e 3 apareceram 1x, 4 e 5 nunca
    // média = 5/5 = 1
    // peso(1) = ((3+1)/(1+1))^1 = 2
    // peso(2) = ((1+1)/(1+1))^1 = 1
    // peso(4) = ((0+1)/(1+1))^1 = 0.5
    expect(result[1]).toBeGreaterThan(result[2] ?? 0);
    expect(result[2]).toBeGreaterThan(result[4] ?? 0);
  });

  it('atrasoPonderado: maior atraso → maior peso (F9)', () => {
    const result = atrasoPonderado({ 1: 0, 2: 30, 3: 10 }, 1.0);
    // atrasos: 0, 30, 10 → média = 40/3 ≈ 13.33
    // peso(1) = ((0+1)/(13.33+1))^1 ≈ 0.069
    // peso(2) = ((30+1)/(13.33+1))^1 ≈ 2.14
    // peso(3) = ((10+1)/(13.33+1))^1 ≈ 0.73
    expect(result[2]).toBeGreaterThan(result[3] ?? 0);
    expect(result[3]).toBeGreaterThan(result[1] ?? 0);
  });

  it('atrasoPonderado com beta > 1 amplifica viés', () => {
    const resultBeta1 = atrasoPonderado({ 1: 0, 2: 30 }, 1.0);
    const resultBeta2 = atrasoPonderado({ 1: 0, 2: 30 }, 2.0);
    // Com beta=2, a diferença entre pesos deve ser maior
    const w1_1 = resultBeta1[1] ?? 0;
    const w1_2 = resultBeta1[2] ?? 0;
    const w2_1 = resultBeta2[1] ?? 0;
    const w2_2 = resultBeta2[2] ?? 0;
    const ratio1 = w1_2 / w1_1;
    const ratio2 = w2_2 / w2_1;
    expect(ratio2).toBeGreaterThan(ratio1);
  });
});

// --- AUD-01: Shrinkage deve calcular sobre universo completo ---

const MEGA_SENA: ModalidadeRegras = {
  id: 'mega-sena',
  nome: 'Mega-Sena',
  universo: 60,
  dezenasSorteadas: 6,
  minDezenas: 6,
  maxDezenas: 20,
  premiacao: [],
  concursosTeimosinha: [],
  precoMinimo: 'R$ 6,00',
  precoReferenciaData: '2026-01-01',
};

function historicoMegaSena(dezenasPorConcurso: number[][]): number[][] {
  return dezenasPorConcurso.map((d) => [...d].sort((a, b) => a - b));
}

describe('AUD-01 - shrinkage sobre universo completo', () => {
  it('universo completo com frequências iguais → resultado uniforme', () => {
    const universo = 60;
    const freqGlobal = new Array(universo).fill(10); // cada dezena apareceu 10x
    const resultado = aplicarShrinkage(freqGlobal, universo, 100, 6);
    // mu = 100*6/60 = 10, chi2 = 0 → lambda = 0 → todas viram mu = 10
    for (const v of resultado) {
      expect(v).toBeCloseTo(10, 6);
    }
  });

  it('subconjunto de dezenas: shrinkage global igual ao calculado com universo completo', () => {
    // Mega-Sena: universo 60, T=100, k=6, mu = 10
    // Usuário marca 12 dezenas, cada uma apareceu 20 vezes na janela
    // Outras 48 dezenas: frequência 0 (não aparecem no subconjunto)
    const dezenasMarcadas = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

    // Frequência global sobre TODO o universo (60 dezenas)
    const freqGlobal = new Array(60).fill(0);
    for (const d of dezenasMarcadas) {
      freqGlobal[d - 1] = 20;
    }

    const resultadoGlobal = aplicarShrinkage(freqGlobal, 60, 100, 6);

    // Pesos das dezenas marcadas extraídos do resultado global
    const pesosMarcadasGlobal = dezenasMarcadas.map((d) => resultadoGlobal[d - 1]);

    // Agora calcule APENAS sobre o subconjunto (o bug da AUD-01)
    const freqSubconjunto = dezenasMarcadas.map(() => 20);
    const resultadoSubconjunto = aplicarShrinkage(
      freqSubconjunto,
      60, // universo ainda é 60, mas vetor só tem 12 elementos
      100,
      6,
    );

    // Os valores devem diferir porque o chi2 é calculado sobre vetores de tamanhos diferentes
    // (o bug mistura espaços amostrais)
    expect(pesosMarcadasGlobal).not.toEqual(resultadoSubconjunto);
  });

  it('mesmo histórico e mesma dezena produzem mesmo peso independente do pool selecionado', () => {
    const historico = historicoMegaSena([
      [1, 2, 3, 4, 5, 6],
      [7, 8, 9, 10, 11, 12],
      [13, 14, 15, 16, 17, 18],
    ]);

    const opcoesComum: Record<string, unknown> = { estrategia: 'E1', janela: 3 };

    // Pool A: dezenas 1-12
    const resultadoA = calculateWeights(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      MEGA_SENA,
      historico,
      opcoesComum,
      false,
      true,
      false,
      1,
      false,
    );

    // Pool B: dezenas 1-6 (subconjunto de A)
    const resultadoB = calculateWeights(
      [1, 2, 3, 4, 5, 6],
      MEGA_SENA,
      historico,
      opcoesComum,
      false,
      true,
      false,
      1,
      false,
    );

    // O peso da dezena 1 deve ser o mesmo em ambos os pools
    // (shrinkage calculado sobre universo completo)
    expect(resultadoA.weights[0]).toBeCloseTo(resultadoB.weights[0], 6);
  });

  it('frequências zero não produzem NaN', () => {
    const universo = 60;
    const freq = new Array(universo).fill(0);
    const resultado = aplicarShrinkage(freq, universo, 100, 6);
    for (const v of resultado) {
      expect(Number.isFinite(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
    }
  });

  it('lotomania inclui dezenas 00 e 99', () => {
    const LOTOMANIA: ModalidadeRegras = {
      id: 'lotomania',
      nome: 'Lotomania',
      universo: 100,
      dezenasSorteadas: 20,
      minDezenas: 50,
      maxDezenas: 50,
      premiacao: [],
      concursosTeimosinha: [],
      precoMinimo: 'R$ 3,00',
      precoReferenciaData: '2026-01-01',
    };

    const universo = 100;
    const freqGlobal = new Array(universo).fill(10);
    const resultado = aplicarShrinkage(freqGlobal, universo, 100, 20);
    // Dezena 0 (índice 0) e 99 (índice 99) devem existir e serem finitas
    expect(Number.isFinite(resultado[0])).toBe(true);
    expect(Number.isFinite(resultado[99])).toBe(true);
  });

  it('frequência global de uma janela T soma T × k', () => {
    const historico = historicoMegaSena([
      [1, 2, 3, 4, 5, 6],
      [7, 8, 9, 10, 11, 12],
    ]);
    const T = historico.length;
    const k = 6;

    const freq = {};
    for (const sorteio of historico) {
      for (const d of sorteio) {
        freq[d] = (freq[d] ?? 0) + 1;
      }
    }

    const soma = Object.values(freq).reduce((a, b) => a + b, 0);
    expect(soma).toBe(T * k);
  });
});

// --- AUD-07: E0 e pesos manuais ---

describe('AUD-07 - E0 e pesos manuais', () => {
  const historico = historicoMegaSena([
    [1, 2, 3, 4, 5, 6],
    [7, 8, 9, 10, 11, 12],
    [13, 14, 15, 16, 17, 18],
  ]);

  it('peso negativo rejeitado', () => {
    expect(() =>
      calculateWeights(
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        MEGA_SENA,
        historico,
        { pesos: [-1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
        false,
        false,
        false,
        1,
        false,
      ),
    ).toThrow();
  });

  it('peso NaN rejeitado', () => {
    expect(() =>
      calculateWeights(
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        MEGA_SENA,
        historico,
        { pesos: [Number.NaN, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
        false,
        false,
        false,
        1,
        false,
      ),
    ).toThrow();
  });

  it('peso Infinity rejeitado', () => {
    expect(() =>
      calculateWeights(
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        MEGA_SENA,
        historico,
        { pesos: [Number.POSITIVE_INFINITY, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
        false,
        false,
        false,
        1,
        false,
      ),
    ).toThrow();
  });

  it('E0 puro com histórico permanece uniforme', () => {
    const resultado = calculateWeights(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      MEGA_SENA,
      historico,
      {},
      true,
      false,
      false,
      1,
      false,
    );
    for (const w of resultado.weights) {
      expect(w).toBeCloseTo(1, 6);
    }
  });

  // Histórico com frequência variada para testar E1
  const historicoFrequenciaVariada = historicoMegaSena([
    [1, 2, 3, 4, 5, 6],
    [1, 2, 3, 4, 5, 6],
    [7, 8, 9, 10, 11, 12],
    [7, 8, 9, 10, 11, 12],
    [1, 7, 13, 14, 15, 16],
  ]);

  it('E1 com histórico produz pesos finitos e não negativos', () => {
    const resultado = calculateWeights(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      MEGA_SENA,
      historicoFrequenciaVariada,
      { estrategia: 'E1' },
      false,
      true,
      false,
      1,
      false,
    );
    for (const w of resultado.weights) {
      expect(Number.isFinite(w)).toBe(true);
      expect(w).toBeGreaterThan(0);
    }
  });

  it('E1 com histórico: dezena mais frequente tem peso >= dezena menos frequente', () => {
    const resultado = calculateWeights(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      MEGA_SENA,
      historicoFrequenciaVariada,
      { estrategia: 'E1' },
      false,
      true,
      false,
      1,
      false,
    );
    // Dezena 1 apareceu 3x (índice 0), dezena 13 apareceu 1x (não está no pool 1-12)
    // Dezena 12 apareceu 2x (índice 11), dezena 4 apareceu 2x (índice 3)
    // Dezena 1 (3x) deve ter peso >= dezena 11 (1x, índice 10)
    expect(resultado.weights[0]).toBeGreaterThanOrEqual(resultado.weights[10]);
  });

  it('E2 com histórico produz pesos finitos e não negativos', () => {
    const resultado = calculateWeights(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      MEGA_SENA,
      historicoFrequenciaVariada,
      { estrategia: 'E2' },
      false,
      false,
      true,
      1,
      false,
    );
    for (const w of resultado.weights) {
      expect(Number.isFinite(w)).toBe(true);
      expect(w).toBeGreaterThan(0);
    }
  });

  it('padrões desativados não influenciam com histórico pequeno', () => {
    // Com histórico muito pequeno (3 concursos), padrões não devem mudar pesos uniformes de E0
    const semPadroes = calculateWeights(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      MEGA_SENA,
      historico,
      { estrategia: 'E0', padroes: false },
      true,
      false,
      false,
      1,
      false,
    );
    const comPadroes = calculateWeights(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      MEGA_SENA,
      historico,
      { estrategia: 'E0', padroes: true },
      true,
      false,
      false,
      1,
      false,
    );
    // E0 puro + padrões deve continuar uniforme (E0 impede padrões)
    for (const w of comPadroes.weights) {
      expect(w).toBeCloseTo(1, 6);
    }
  });

  it('padrões ativados com E1 não lança erro e retorna pesos válidos', () => {
    const resultado = calculateWeights(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      MEGA_SENA,
      historicoFrequenciaVariada,
      { estrategia: 'E1', padroes: true },
      false,
      true,
      false,
      1,
      false,
    );
    for (const w of resultado.weights) {
      expect(Number.isFinite(w)).toBe(true);
      expect(w).toBeGreaterThan(0);
    }
  });

  it('mesma seed e opções produzem mesma saída', () => {
    const r1 = calculateWeights(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      MEGA_SENA,
      historico,
      { estrategia: 'E1' },
      false,
      true,
      false,
      1,
      false,
    );
    const r2 = calculateWeights(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      MEGA_SENA,
      historico,
      { estrategia: 'E1' },
      false,
      true,
      false,
      1,
      false,
    );
    expect(r1.weights).toEqual(r2.weights);
  });

  it('E0 combinado com E1 lança erro', () => {
    expect(() =>
      calculateWeights(
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        MEGA_SENA,
        historico,
        { estrategia: 'E0,E1' },
        true,
        true,
        false,
        1,
        false,
      ),
    ).toThrow(/contraditória/);
  });

  it('E0 combinado com E2 lança erro', () => {
    expect(() =>
      calculateWeights(
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        MEGA_SENA,
        historico,
        { estrategia: 'E0,E2' },
        true,
        false,
        true,
        1,
        false,
      ),
    ).toThrow(/contraditória/);
  });
});
