/**
 * Fachada principal de geração de jogos.
 * Orquestra todos os submódulos.
 */

import { getCacheStats } from '../combinatorics';
import { validarHistorico, validarJogoGerado } from '../guards';
import { type IRandom, mulberry32, newSeed } from '../rng';
import { maxUniverso, minUniverso, modalidadePorId } from '../rules';
import { ultimosN } from '../stats';
import type { Game, GameRequest } from '../types';
import { ALGORITHM_VERSION } from '../version';

// Adaptive window removed (J6): in honest lottery, no window is better than uniform
import { runCalibration } from './calibration';
import { generateCandidatePool, generateCandidates } from './candidates';
import { diversifyWithSA } from './diversification';
import { createFilterChecker } from './filters';
import { asStringArray, betaFromOpcoes, extractConcursos, opt } from './options';
import { parseRequest } from './parse-request';
import { calculateWeights } from './weights';

export type { Game, GameRequest };
export { parseRequest };

export type ProgressCallback = (progress: {
  phase: 'weights' | 'candidates' | 'diversifying' | 'fallback' | 'complete';
  progress: number; // 0-100
  message: string;
  stats?: { tentativas: number; aceitos: number; jogosGerados: number };
}) => void;

/** Tipo para informações de fallback */
interface FallbackInfo {
  removidos: Array<'E3' | 'E4' | 'calendario'>;
  motivo: string;
  profundidade: number;
  taxaAceitacaoOriginal?: number;
  estrategiasAtivasAntes?: string[];
}

/** Calcula capacidade combinatória: C(n, k) - quantos jogos distintos possíveis */
function capacidadeCombinatoria(n: number, k: number): number {
  if (k > n || k < 0) return 0;
  if (k === 0 || k === n) return 1;
  // Usar multiplicação/divisão iterativa para evitar overflow
  let resultado = 1;
  const kk = k > n - k ? n - k : k;
  for (let i = 1; i <= kk; i++) {
    resultado = Math.floor((resultado * (n - kk + i)) / i);
    if (resultado > 1e12) return 1e12; // Cap para evitar números gigantes
  }
  return resultado;
}

/** Executa uma iteração de geração com opções específicas, retorna jogos + metadados + fallbacks desta iteração */
function executarGeracao(
  request: GameRequest,
  opcoes: Record<string, unknown> | undefined,
  q: number,
  rng: IRandom,
  dezenasValidas: number[],
  tamanho: number,
  modalidade: ReturnType<typeof modalidadePorId>,
  windowed: number[][],
  onProgress?: ProgressCallback,
): {
  games: Game[];
  tentativas: number;
  aceitos: number;
  fallbacksDestaIteracao: FallbackInfo[];
} {
  const estrategiaTokens = asStringArray(
    opt(opcoes, 'estrategia', 'strategy', 'metodo', 'method', 'modo', 'mode', 'E'),
  );
  const flag = (k: string) => {
    const v = opt(opcoes, k);
    return v === true || v === 1 || v === '1' || v === 'true';
  };

  const beta = betaFromOpcoes(opcoes);
  const evitaCal =
    flag('evitaCalendario') ||
    flag('evitaPadraoCalendario') ||
    flag('calendario') ||
    flag('evitaCal');
  const usarPadroes = flag('padroes') || flag('patterns') || flag('patternWeights') || flag('p');
  const usarSA = flag('sa') || flag('simulatedAnnealing') || flag('useSA');

  const usarE0 =
    flag('E0') ||
    flag('e0') ||
    estrategiaTokens.some(
      (t) => t === 'e0' || t === 'uniforme' || t === 'aleatorio' || t === 'random',
    );
  const usarE1 =
    flag('E1') ||
    flag('e1') ||
    flag('frequentes') ||
    flag('maisFrequentes') ||
    estrategiaTokens.some((t) => t === 'e1' || t === 'frequentes' || t === 'maisFrequentes');
  const usarE2 =
    flag('E2') ||
    flag('e2') ||
    flag('atrasadas') ||
    flag('maisAtrasadas') ||
    estrategiaTokens.some((t) => t === 'e2' || t === 'atrasadas' || t === 'maisAtrasadas');
  const usarE3 =
    flag('E3') ||
    flag('e3') ||
    flag('filtros') ||
    flag('filtro') ||
    flag('equilibrio') ||
    estrategiaTokens.some((t) => t === 'e3' || t === 'filtros' || t === 'equilibrio');
  const usarE4 =
    flag('E4') ||
    flag('e4') ||
    flag('diversificar') ||
    flag('diversify') ||
    estrategiaTokens.some((t) => t === 'e4' || t === 'diversificar' || t === 'diversify');

  const temEstrategia = usarE0 || usarE1 || usarE2 || usarE3 || usarE4;
  const usarE0Final = temEstrategia ? usarE0 : true;

  const { weights } = calculateWeights(
    dezenasValidas,
    modalidade,
    windowed,
    opcoes ?? {},
    usarE0Final,
    usarE1,
    usarE2,
    beta,
    evitaCal,
    usarPadroes,
  );

  const filtrosAtivos = usarE3;
  const passaFiltros = createFilterChecker(modalidade, filtrosAtivos, evitaCal, windowed);

  const baseTentativas = Math.max(100, q * 100);
  const maxTentativas = filtrosAtivos || evitaCal ? baseTentativas * 20 : baseTentativas;

  const updateProgress = (phase: 'candidates' | 'diversifying', current: number, total: number) => {
    const progress = Math.min(10 + Math.floor((current / total) * 80), 90);
    onProgress?.({
      phase,
      progress,
      message:
        phase === 'candidates'
          ? `Gerando candidatos... ${current}/${total}`
          : `Diversificando... ${current}/${total}`,
    });
  };

  let games: Game[] = [];
  let tentativas = 0;
  let aceitos = 0;
  const fallbacksDestaIteracao: FallbackInfo[] = [];

  // GEN-07: Timestamp único por lote (não por jogo)
  const generatedAt = new Date().toISOString();
  let jogoCounter = 0;

  if (!usarE4) {
    // Modo simples: gera jogos diretamente
    const result = generateCandidates(
      dezenasValidas,
      weights,
      tamanho,
      q,
      rng,
      passaFiltros,
      maxTentativas,
      updateProgress,
    );
    games = result.candidatos.map((dezenas) => {
      jogoCounter++;
      return {
        id: `${modalidade.id}-${jogoCounter}-${generatedAt}`,
        dezenas,
        timestamp: generatedAt,
        modalidade: request.modalidade,
      };
    });
    tentativas = result.tentativas;
    aceitos = result.aceitos;

    // Fallback: se filtros muito restritivos impedem geração, relaxa filtros
    if (games.length < q && (filtrosAtivos || evitaCal)) {
      const taxaOriginal = tentativas > 0 ? aceitos / tentativas : 1;
      const estrategiasAntes = [
        usarE0Final && 'E0 (uniforme)',
        usarE1 && 'E1 (frequência)',
        usarE2 && 'E2 (atraso)',
        usarE3 && 'E3 (filtros)',
        usarE4 && 'E4 (diversificação)',
      ].filter(Boolean) as string[];
      fallbacksDestaIteracao.push({
        removidos: ['E3', 'calendario'],
        motivo:
          'Filtros de equilíbrio (E3) e/ou evitaCalendario impediram a geração de jogos suficientes',
        profundidade: 0,
        taxaAceitacaoOriginal: taxaOriginal,
        estrategiasAtivasAntes: estrategiasAntes,
      });
    }

    // Último recurso: gera sem nenhum filtro (E0)
    if (games.length < q) {
      const taxaOriginal = tentativas > 0 ? aceitos / tentativas : 1;
      const estrategiasAntes = [
        usarE0Final && 'E0 (uniforme)',
        usarE1 && 'E1 (frequência)',
        usarE2 && 'E2 (atraso)',
        usarE3 && 'E3 (filtros)',
        usarE4 && 'E4 (diversificação)',
      ].filter(Boolean) as string[];
      fallbacksDestaIteracao.push({
        removidos: ['E3', 'E4', 'calendario'],
        motivo: 'Todos os filtros e diversificação removidos; geração em modo uniforme (E0)',
        profundidade: 0,
        taxaAceitacaoOriginal: taxaOriginal,
        estrategiasAtivasAntes: estrategiasAntes,
      });
    }
  } else {
    // E4: modo diversificação — precisa de mais tentativas pois filtra candidatos
    const maxTentativasE4 = Math.max(maxTentativas, 10000);
    const result = generateCandidatePool(
      dezenasValidas,
      weights,
      tamanho,
      q,
      rng,
      passaFiltros,
      maxTentativasE4,
      updateProgress,
    );

    const pool = result.candidatos;
    tentativas = result.tentativas;
    aceitos = result.aceitos;

    // GEN-06: Pool contém jogos candidatos completos, não dezenas individuais.
    // pool.length já é o número de candidatos distintos disponíveis.
    // Verificar se há candidatos suficientes para selecionar q jogos distintos.
    if (pool.length < q) {
      const taxaOriginal = tentativas > 0 ? aceitos / tentativas : 1;
      const estrategiasAntes = [
        usarE0Final && 'E0 (uniforme)',
        usarE1 && 'E1 (frequência)',
        usarE2 && 'E2 (atraso)',
        usarE3 && 'E3 (filtros)',
        usarE4 && 'E4 (diversificação)',
      ].filter(Boolean) as string[];
      fallbacksDestaIteracao.push({
        removidos: ['E4'],
        motivo: `Pool de ${pool.length} candidatos insuficiente para ${q} jogos distintos solicitados`,
        profundidade: 0,
        taxaAceitacaoOriginal: taxaOriginal,
        estrategiasAtivasAntes: estrategiasAntes,
      });
    }

    // Fallback: se pool insuficiente (vazio OU menor que q)
    if (pool.length === 0 || pool.length < q) {
      const taxaOriginal = tentativas > 0 ? aceitos / tentativas : 1;
      const estrategiasAntes = [
        usarE0Final && 'E0 (uniforme)',
        usarE1 && 'E1 (frequência)',
        usarE2 && 'E2 (atraso)',
        usarE3 && 'E3 (filtros)',
        usarE4 && 'E4 (diversificação)',
      ].filter(Boolean) as string[];
      fallbacksDestaIteracao.push({
        removidos: ['E4'],
        motivo:
          pool.length === 0
            ? 'Diversificação (E4) não conseguiu gerar candidatos válidos'
            : `Pool de ${pool.length} candidatos insuficiente para ${q} jogos distintos`,
        profundidade: 0,
        taxaAceitacaoOriginal: taxaOriginal,
        estrategiasAtivasAntes: estrategiasAntes,
      });
    } else {
      // Diversificação (SA ou greedy)
      const selecionados = diversifyWithSA(pool, q, rng, usarSA, (_phase, progress, message) => {
        onProgress?.({ phase: 'diversifying', progress, message });
      });

      games = selecionados.map((dezenas) => {
        jogoCounter++;
        return {
          id: `${modalidade.id}-${jogoCounter}-${generatedAt}`,
          dezenas,
          timestamp: generatedAt,
          modalidade: request.modalidade,
        };
      });
    }
  }

  return { games, tentativas, aceitos, fallbacksDestaIteracao };
}

export function generateGames(
  request: GameRequest,
  quantidade?: number,
  rngOrSeed: IRandom | number = mulberry32(newSeed()),
  onProgress?: ProgressCallback,
): Game[] & {
  games: Game[];
  meta: {
    algorithmVersion: string;
    seed: number;
    janela: number;
    taxaAceitacao: number;
    estrategiasAtivas: string[];
    tamanhoAposta: number;
    dezenasMarcadas: number;
    universo: number;
    tentativas: number;
    jogosGerados: number;
    cacheHits: number;
    cacheSize: number;
    fallbackDepth: number;
    fallback?: FallbackInfo[];
    calibracao?: {
      brierScore: number;
      ece: number;
      interpretacao: string;
      bins: number;
      amostras: number;
    };
  };
} {
  const modalidade = modalidadePorId(request.modalidade);

  const dezenasValidas = request.dezenasMarcadas.filter(
    (d) => d >= minUniverso(modalidade.id) && d <= maxUniverso(modalidade.id),
  );

  const tamanho = request.tamanhoAposta ?? modalidade.minDezenas;
  if (dezenasValidas.length < tamanho) {
    throw new Error('Número insuficiente de dezenas para gerar jogo.');
  }

  const q = quantidade ?? request.quantidade ?? 3;
  if (!Number.isInteger(q) || q < 1 || q > 10) {
    throw new Error('Quantidade inválida (1 a 10).');
  }

  // GEN-01: Validar histórico antes de enviar ao motor
  let historicoParaMotor: number[][] | undefined;
  if (request.historico && request.historico.length > 0) {
    const validacaoHistorico = validarHistorico(request.historico, request.modalidade);
    if (!validacaoHistorico.valido) {
      throw new Error(`Histórico inválido para ${request.modalidade}: ${validacaoHistorico.erro}`);
    }
    historicoParaMotor = request.historico;
  }

  const capacidade = capacidadeCombinatoria(dezenasValidas.length, tamanho);
  if (capacidade < q) {
    throw new Error(
      `O conjunto de ${dezenasValidas.length} dezenas só permite ${capacidade} jogo(s) distinto(s) de ${tamanho} dezenas. Reduza a quantidade ou marque mais dezenas.`,
    );
  }

  // Garantir que concursos nunca seja undefined para o tipo de executarGeracao
  let concursosParaMotor: number[][] | undefined;

  let rng: IRandom;
  let seed: number;
  let seedExterno = false;
  if (typeof rngOrSeed === 'number') {
    seed = rngOrSeed;
    rng = mulberry32(seed);
  } else {
    rng = rngOrSeed;
    seed = -1;
    seedExterno = true;
  }

  const opcoesOriginais = request.opcoes as Record<string, unknown> | undefined;
  const calibrar = opt(opcoesOriginais, 'calibrar', 'calibration') === true;

  const janelaReq = (() => {
    const v = opt(opcoesOriginais, 'janela', 'window', 'N', 'janelaConcursos');
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) return Math.floor(v);
    if (typeof v === 'string') {
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) return Math.floor(n);
    }
    return 100;
  })();

  // Usar histórico validado da request quando disponível, senão fallback para opcoes (compatibilidade)
  const concursos = concursosParaMotor;
  const janelaFinal = janelaReq;
  const windowed = concursos ? ultimosN(concursos, janelaFinal) : [];
  const janelaUsada = windowed.length > 0 ? windowed.length : janelaFinal;

  // Progress: pesos calculados
  onProgress?.({ phase: 'weights', progress: 10, message: 'Calculando pesos das dezenas...' });

  // Loop iterativo com fallback (máximo 3 iterações = profundidade 2)
  let opcoesAtuais = { ...opcoesOriginais };
  let allGames: Game[] = [];
  let totalTentativas = 0;
  let totalAceitos = 0;
  const allFallbacks: FallbackInfo[] = [];
  let fallbackDepth = 0;
  const maxFallbackDepth = 2;

  for (let iteracao = 0; iteracao <= maxFallbackDepth; iteracao++) {
    const resultado = executarGeracao(
      request,
      opcoesAtuais,
      q,
      rng,
      dezenasValidas,
      tamanho,
      modalidade,
      windowed,
      onProgress,
    );

    allGames = resultado.games;
    totalTentativas += resultado.tentativas;
    totalAceitos += resultado.aceitos;
    allFallbacks.push(
      ...resultado.fallbacksDestaIteracao.map((fb) => ({
        ...fb,
        profundidade: iteracao,
      })),
    );

    // Se gerou jogos suficientes, para o loop
    if (allGames.length >= q) {
      allGames = allGames.slice(0, q);
      break;
    }

    // Se não há mais iterações permitidas, lança erro
    if (iteracao >= maxFallbackDepth) {
      throw new Error('Não foi possível gerar jogos suficientes mesmo após fallbacks.');
    }

    // Preparar próxima iteração com estratégias reduzidas
    const ultimoFallback =
      resultado.fallbacksDestaIteracao[resultado.fallbacksDestaIteracao.length - 1];
    if (ultimoFallback) {
      const removidos = ultimoFallback.removidos;
      // Normaliza para lista de tokens (a UI envia string em E0..E4 e array no Combinado)
      const tokensAtuais = asStringArray(
        opt(opcoesAtuais, 'estrategia', 'strategy', 'metodo', 'method', 'modo', 'mode', 'E'),
      );
      const novaEstrategia = tokensAtuais.filter(
        (t) => !removidos.some((r) => t.toLowerCase() === r.toLowerCase()),
      );

      opcoesAtuais = {
        ...opcoesAtuais,
        estrategia: novaEstrategia,
        filtros: !removidos.includes('E3'),
        diversificar: !removidos.includes('E4'),
        evitaCalendario: !removidos.includes('calendario'),
      };
    }
    fallbackDepth = iteracao + 1;
  }

  // Validar cada jogo gerado (assert final via guards)
  for (const jogo of allGames) {
    if (!validarJogoGerado(jogo.dezenas, request.modalidade)) {
      throw new Error(
        `Jogo gerado inválido: ${jogo.dezenas.join(', ')} para ${request.modalidade}`,
      );
    }
  }

  // Progress final
  onProgress?.({
    phase: 'complete',
    progress: 100,
    message: 'Jogos gerados com sucesso!',
    stats: { tentativas: totalTentativas, aceitos: totalAceitos, jogosGerados: allGames.length },
  });

  // Calibração opcional
  let calibrationResult: ReturnType<typeof runCalibration> | undefined;
  if (calibrar && windowed.length > 0 && allGames.length > 0) {
    onProgress?.({
      phase: 'complete',
      progress: 100,
      message: 'Calculando calibração...',
      stats: { tentativas: totalTentativas, aceitos: totalAceitos, jogosGerados: allGames.length },
    });
    calibrationResult = runCalibration(
      windowed,
      modalidade,
      allGames.map((g) => ({ dezenas: [...g.dezenas] })),
    );
  }

  const cacheStats = getCacheStats();

  // Determinar estratégias ativas FINAIS (após fallbacks)
  const estrategiaTokens = asStringArray(
    opt(opcoesAtuais, 'estrategia', 'strategy', 'metodo', 'method', 'modo', 'mode', 'E'),
  );
  const flag = (k: string) => {
    const v = opt(opcoesAtuais, k);
    return v === true || v === 1 || v === '1' || v === 'true';
  };
  const usarE0Final =
    flag('E0') ||
    flag('e0') ||
    estrategiaTokens.some(
      (t) => t === 'e0' || t === 'uniforme' || t === 'aleatorio' || t === 'random',
    );
  const usarE1Final =
    flag('E1') ||
    flag('e1') ||
    flag('frequentes') ||
    flag('maisFrequentes') ||
    estrategiaTokens.some((t) => t === 'e1' || t === 'frequentes' || t === 'maisFrequentes');
  const usarE2Final =
    flag('E2') ||
    flag('e2') ||
    flag('atrasadas') ||
    flag('maisAtrasadas') ||
    estrategiaTokens.some((t) => t === 'e2' || t === 'atrasadas' || t === 'maisAtrasadas');
  const usarE3Final =
    flag('E3') ||
    flag('e3') ||
    flag('filtros') ||
    flag('filtro') ||
    flag('equilibrio') ||
    estrategiaTokens.some((t) => t === 'e3' || t === 'filtros' || t === 'equilibrio');
  const usarE4Final =
    flag('E4') ||
    flag('e4') ||
    flag('diversificar') ||
    flag('diversify') ||
    estrategiaTokens.some((t) => t === 'e4' || t === 'diversificar' || t === 'diversify');

  const estrategiasAtivasFinais = [
    usarE0Final && 'E0 (uniforme)',
    usarE1Final && 'E1 (frequência)',
    usarE2Final && 'E2 (atraso)',
    usarE3Final && 'E3 (filtros)',
    usarE4Final && 'E4 (diversificação)',
  ].filter(Boolean) as string[];
  if (estrategiasAtivasFinais.length === 0) estrategiasAtivasFinais.push('E0 (uniforme)');

  const result = allGames as Game[] & {
    games: Game[];
    meta: {
      algorithmVersion: string;
      seed: number;
      janela: number;
      janelaOtima?: number;
      taxaAceitacao: number;
      estrategiasAtivas: string[];
      tamanhoAposta: number;
      dezenasMarcadas: number;
      universo: number;
      tentativas: number;
      jogosGerados: number;
      cacheHits: number;
      cacheSize: number;
      fallbackDepth: number;
      calibracao?: {
        brierScore: number;
        ece: number;
        interpretacao: string;
        bins: number;
        amostras: number;
      };
      // GEN-03: Informações da janela de histórico realmente utilizada
      janelaSolicitada?: number;
      janelaReal?: number;
      ultimoConcurso?: number;
      ultimaData?: string;
      historicoDisponivel?: boolean;
    };
  };

  result.games = allGames;

  const metaBase = {
    algorithmVersion: ALGORITHM_VERSION,
    seed,
    seedExterno,
    janela: janelaUsada,
    janelaSolicitada: janelaReq,
    janelaReal: janelaUsada,
    taxaAceitacao: totalTentativas > 0 ? totalAceitos / totalTentativas : 1,
    estrategiasAtivas: estrategiasAtivasFinais,
    tamanhoAposta: tamanho,
    dezenasMarcadas: dezenasValidas.length,
    universo: modalidade.universo,
    tentativas: totalTentativas,
    jogosGerados: allGames.length,
    cacheHits: cacheStats.comb + cacheStats.factorial,
    cacheSize: cacheStats.comb + cacheStats.factorial,
    fallbackDepth,
    fallback: allFallbacks.length > 0 ? allFallbacks : undefined,
    historicoDisponivel: windowed.length > 0,
  };

  result.meta = calibrationResult
    ? {
        ...metaBase,
        calibracao: {
          brierScore: calibrationResult.brierScore,
          ece: calibrationResult.ece,
          interpretacao: calibrationResult.interpretacao,
          bins: calibrationResult.bins,
          amostras: calibrationResult.resultados.reduce((s, r) => s + r.n, 0),
        },
      }
    : metaBase;

  return result;
}
