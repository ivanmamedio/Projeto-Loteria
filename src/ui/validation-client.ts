/**
 * Validação estatística no client-side.
 * Carrega dados via fetch e roda os testes no navegador.
 */

import { mulberry32 } from '../domain/rng';
import { gerarRelatorioValidacao } from '../domain/validation';
import { buildUrl } from '../utils/base-url';

const MODALIDADES = ['mega-sena', 'lotofacil', 'quina', 'lotomania'] as const;
type ModalidadeId = (typeof MODALIDADES)[number];

export interface ValidacaoClientResult {
  success: boolean;
  modalidade: string;
  timestamp: string;
  resumo: string;
  detalhes: {
    runsTest: Record<
      string,
      {
        runs: number;
        expected: number;
        z: number;
        pValue: number;
        interpretacao: string;
      }
    >;
    autocorrelacao: Record<
      string,
      {
        interpretacao: string;
        significantLags: number[];
      }
    >;
    ksTest: Record<
      string,
      {
        ksStatistic: number;
        criticalValue: number;
        pValue: number;
        interpretacao: string;
      }
    >;
    calibracao: {
      ece: number;
      brierScore: number;
      interpretacao: string;
    };
    bootstrapMediaAtraso: {
      media: number;
      ic95: [number, number];
    };
  };
  veredito: string;
  erro?: string;
}

/**
 * Executa validação completa no client-side.
 * Carrega o histórico via fetch e roda os testes estatísticos.
 */
export async function executarValidacaoClient(
  modalidade: ModalidadeId,
): Promise<ValidacaoClientResult> {
  if (!MODALIDADES.includes(modalidade)) {
    return {
      success: false,
      modalidade,
      timestamp: new Date().toISOString(),
      resumo: '',
      detalhes: {
        runsTest: {},
        autocorrelacao: {},
        ksTest: {},
        calibracao: { ece: 0, brierScore: 0, interpretacao: '' },
        bootstrapMediaAtraso: { media: 0, ic95: [0, 0] },
      },
      veredito: '',
      erro: 'Modalidade inválida',
    };
  }

  try {
    // Carregar histórico do JSON público
    const res = await fetch(buildUrl(`data/${modalidade}.json`));

    if (!res.ok) {
      throw new Error('Falha ao carregar dados da modalidade');
    }

    const data = await res.json();

    if (!data?.concursos) {
      throw new Error('Dados inválidos: concursos não encontrados');
    }

    const historico = data.concursos.map((c: { dezenas: number[] }) => c.dezenas);

    // Rodar validação completa (client-side)
    const relatorio = gerarRelatorioValidacao(historico, modalidade);

    return {
      success: true,
      modalidade,
      timestamp: new Date().toISOString(),
      resumo: relatorio.resumo,
      detalhes: {
        runsTest: Object.fromEntries(
          Object.entries(relatorio.runsTest).map(([k, v]) => [
            k,
            {
              runs: v.runs,
              expected: v.expected,
              z: v.z,
              pValue: v.pValue,
              interpretacao: v.interpretacao,
            },
          ]),
        ),
        autocorrelacao: Object.fromEntries(
          Object.entries(relatorio.autocorrelacao).map(([k, v]) => [
            k,
            {
              interpretacao: v.interpretacao,
              significantLags: v.significantLags,
            },
          ]),
        ),
        ksTest: Object.fromEntries(
          Object.entries(relatorio.ksTestAtrasos).map(([k, v]) => [
            k,
            {
              ksStatistic: v.ksStatistic,
              criticalValue: v.criticalValue,
              pValue: v.pValue,
              interpretacao: v.interpretacao,
            },
          ]),
        ),
        calibracao: {
          ece: relatorio.calibracao.ece,
          brierScore: relatorio.calibracao.brierScore,
          interpretacao: relatorio.calibracao.interpretacao,
        },
        bootstrapMediaAtraso: relatorio.bootstrapMediaAtraso,
      },
      veredito: relatorio.interpretacaoGeral,
    };
  } catch (error) {
    return {
      success: false,
      modalidade,
      timestamp: new Date().toISOString(),
      resumo: '',
      detalhes: {
        runsTest: {},
        autocorrelacao: {},
        ksTest: {},
        calibracao: { ece: 0, brierScore: 0, interpretacao: '' },
        bootstrapMediaAtraso: { media: 0, ic95: [0, 0] },
      },
      veredito: '',
      erro: error instanceof Error ? error.message : String(error),
    };
  }
}
