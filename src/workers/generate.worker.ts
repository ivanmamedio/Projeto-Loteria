// Web Worker para geração de jogos (não bloqueia UI principal)
// Compilado como módulo separado para Astro

import { generateGames } from '../domain/generate';
import { type ModalidadeId, modalidadePorId } from '../domain/rules';

type WorkerMessage = { type: 'generate'; payload: GeneratePayload } | { type: 'cancel' };

type GeneratePayload = {
  modalidade: ModalidadeId;
  dezenasMarcadas: number[];
  opcoes: Record<string, unknown>;
  quantidade: number;
  concursos?: readonly number[][];
  seed: number;
};

type WorkerResponse =
  | { type: 'progress'; progress: ProgressData }
  | { type: 'result'; games: GameResult[]; meta: GameMeta }
  | { type: 'error'; message: string };

type ProgressData = {
  phase: 'weights' | 'candidates' | 'diversifying' | 'fallback' | 'complete';
  progress: number;
  message: string;
  stats?: { tentativas: number; aceitos: number; jogosGerados: number };
};

type GameResult = {
  dezenas: readonly number[];
  meta: { janela: number; taxaAceitacao: number };
};

type FallbackInfo = {
  removidos: Array<'E3' | 'E4' | 'calendario'>;
  motivo: string;
  profundidade: number;
};

type GameMeta = {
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

const isDev = import.meta.env.DEV;
const log = (msg: string, data?: unknown) => {
  if (isDev) console.log(msg, data);
};

self.onmessage = async (e: MessageEvent<WorkerMessage>) => {
  if (e.data.type === 'generate') {
    const { modalidade, dezenasMarcadas, opcoes, quantidade, concursos, seed } = e.data.payload;

    log('[Worker] Iniciando geração', {
      modalidade,
      quantidade,
      opcoes,
      dezenasMarcadasCount: dezenasMarcadas.length,
      concursosLength: concursos?.length,
      seed,
    });

    try {
      // Validar modalidade
      modalidadePorId(modalidade);

      // Adicionar concursos como historico na request (o motor le request.historico, nao opcoes.concursos)
      log('[Worker] Chamando generateGames', {
        modalidade,
        quantidade,
        opcoes,
        concursosLength: concursos?.length,
      });

      const resultado = generateGames(
        {
          modalidade,
          dezenasMarcadas,
          opcoes,
          ...(concursos !== undefined ? { historico: concursos } : {}),
        },
        quantidade,
        seed,
        (progress: ProgressData) => {
          log('[Worker] Progresso:', progress);
          self.postMessage({ type: 'progress', progress } as WorkerResponse);
        },
      );

      log('[Worker] Geração concluída', {
        jogosGerados: resultado.games?.length,
        jogosGeradosArray: resultado.games?.map((g) => g.dezenas.length),
      });

      // Transformar para o formato esperado pelo worker
      const gamesResult = resultado.games.map((g) => ({
        dezenas: g.dezenas,
        meta: { janela: resultado.meta.janela, taxaAceitacao: resultado.meta.taxaAceitacao },
      }));
      const metaResult = {
        algorithmVersion: resultado.meta.algorithmVersion,
        seed: resultado.meta.seed,
        janela: resultado.meta.janela,
        taxaAceitacao: resultado.meta.taxaAceitacao,
        estrategiasAtivas: resultado.meta.estrategiasAtivas,
        tamanhoAposta: resultado.meta.tamanhoAposta,
        dezenasMarcadas: resultado.meta.dezenasMarcadas,
        universo: resultado.meta.universo,
        tentativas: resultado.meta.tentativas,
        jogosGerados: resultado.meta.jogosGerados,
        cacheHits: resultado.meta.cacheHits,
        cacheSize: resultado.meta.cacheSize,
        fallbackDepth: resultado.meta.fallbackDepth,
        fallback: resultado.meta.fallback,
        calibracao: resultado.meta.calibracao,
      };

      self.postMessage({
        type: 'result',
        games: gamesResult,
        meta: metaResult,
      } as WorkerResponse);
    } catch (err) {
      console.error('[Worker] Erro:', err);
      self.postMessage({
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      } as WorkerResponse);
    }
  }
};
