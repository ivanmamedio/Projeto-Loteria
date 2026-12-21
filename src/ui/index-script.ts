import { newSeed } from '../domain/rng';
import {
  MODALIDADES_VALIDAS,
  type ModalidadeId,
  dezenasDoUniverso,
  modalidadePorId,
} from '../domain/rules';
import { pad2 } from './format';
import { addHistory, clearHistory, loadHistory } from './history';
import { type LoadResult, loadData } from './load-data';
import { atualizarHeroStats } from './stats-hero';

type GameResult = {
  dezenas: number[];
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
  janelaOtima?: number;
  // GEN-03: Informações do último concurso e data realmente utilizados
  ultimoConcurso?: number;
  ultimaData?: string;
  historicoDisponivel?: boolean;
};

// Geração na thread principal (web worker pode ser adicionado futuramente com plugin Vite adequado)

console.info('[UI] Using main thread for game generation');

import { generateGames } from '../domain/generate';

async function generate(
  payload: WorkerPayload,
  onProgress?: (progress: ProgressData) => void,
): Promise<{ games: GameResult[]; meta: GameMeta }> {
  // Run generation on main thread with progress updates
  // Use setTimeout to allow UI to update between phases
  const {
    modalidade,
    dezenasMarcadas,
    opcoes,
    quantidade,
    historico,
    seed,
    ultimoConcurso,
    ultimoConcursoData,
  } = payload;

  onProgress?.({ phase: 'weights', progress: 10, message: 'Iniciando...' });

  // Yield to event loop to allow UI update
  await new Promise((resolve) => setTimeout(resolve, 0));

  const request = {
    modalidade,
    dezenasMarcadas,
    opcoes,
    ...(historico !== undefined ? { historico } : {}),
  };

  onProgress?.({ phase: 'candidates', progress: 30, message: 'Gerando candidatos...' });

  // Yield to event loop
  await new Promise((resolve) => setTimeout(resolve, 0));

  // Passa o número da seed (não o objeto rng) para que generateGames preserve a seed em meta.seed
  const generatedGames = generateGames(request, quantidade, seed, onProgress);

  onProgress?.({ phase: 'complete', progress: 100, message: 'Concluído' });

  // Transform Game[] to GameResult[]
  const games: GameResult[] = generatedGames.map((g) => ({
    dezenas: [...g.dezenas],
    meta: { janela: generatedGames.meta.janela, taxaAceitacao: generatedGames.meta.taxaAceitacao },
  }));

  const metaCompleto: GameMeta = {
    ...generatedGames.meta,
    ...(ultimoConcurso !== undefined ? { ultimoConcurso } : {}),
    ...(ultimoConcursoData !== undefined ? { ultimaData: ultimoConcursoData } : {}),
  };

  return { games, meta: metaCompleto };
}

type ProgressData = {
  phase: 'weights' | 'candidates' | 'diversifying' | 'fallback' | 'complete';
  progress: number;
  message: string;
  stats?: { tentativas: number; aceitos: number; jogosGerados: number };
};

type WorkerPayload = {
  modalidade: ModalidadeId;
  dezenasMarcadas: number[];
  opcoes: Record<string, unknown>;
  quantidade: number;
  historico?: readonly number[][];
  seed: number;
  ultimoConcurso?: number;
  ultimoConcursoData?: string;
};

// Elementos do hero
const heroResult = document.getElementById('hero-result') as HTMLElement;
const btnSorteioHero = document.getElementById('btn-sorteio-hero') as HTMLButtonElement;
const modalityBtns = document.querySelectorAll(
  '.modality-picker .modality-card',
) as NodeListOf<HTMLButtonElement>;

// Elementos do gerador principal
const selectMod = document.getElementById('modalidade') as HTMLSelectElement;
const params = new URLSearchParams(window.location.search);
const inicial = params.get('modalidade');
if (inicial && (MODALIDADES_VALIDAS as readonly string[]).includes(inicial)) {
  selectMod.value = inicial;
}

const qInput = document.getElementById('quantidade') as HTMLInputElement;
const estrategia = document.getElementById('estrategia') as HTMLSelectElement;
const filtros = document.getElementById('filtros') as HTMLInputElement;
const diversificar = document.getElementById('diversificar') as HTMLInputElement;
const evitaCal = document.getElementById('evitaCal') as HTMLInputElement;
const janela = document.getElementById('janela') as HTMLInputElement;
const autoSelecionar = document.getElementById('autoSelecionar') as HTMLInputElement;
const btn = document.getElementById('btn-gerar') as HTMLButtonElement;
const out = document.getElementById('resultado') as HTMLElement;
const meta = document.getElementById('meta') as HTMLElement;
const grade = document.getElementById('grade-dezenas') as HTMLElement;
const selecaoInfo = document.getElementById('selecao-info') as HTMLElement;
const btnLimparGrade = document.getElementById('btn-limpar-grade') as HTMLButtonElement;
const btnSelecionarTodos = document.getElementById('btn-selecionar-todos') as HTMLButtonElement;
const historicoLista = document.getElementById('historico-lista') as HTMLElement;
const historicoVazio = document.getElementById('historico-vazio') as HTMLElement;
const btnLimparHistorico = document.getElementById('btn-limpar-historico') as HTMLButtonElement;
const btnCompartilharSelecao = document.getElementById(
  'btn-compartilhar-selecao',
) as HTMLButtonElement | null;
const btnCopiarPix = document.getElementById('btn-copiar-pix') as HTMLButtonElement | null;

const selecionadas = new Set<number>();
let ultimosJogos: number[][] = [];

// --- Modalidade Picker (Hero) ---
function setModalidadeHero(mod: string): void {
  selectMod.value = mod;

  // Atualizar botões do hero
  for (const b of modalityBtns) {
    const isActive = b.dataset.modalidade === mod;
    b.setAttribute('aria-pressed', String(isActive));
    if (isActive) {
      b.classList.add('active');
    } else {
      b.classList.remove('active');
    }
  }

  // A10: "Evitar padrão de calendário" só se aplica a Mega-Sena e Quina
  const aplicaCalendario = mod === 'mega-sena' || mod === 'quina';
  if (evitaCal) {
    evitaCal.disabled = !aplicaCalendario;
    if (!aplicaCalendario) evitaCal.checked = false;
    evitaCal.nextElementSibling?.classList.toggle('opacity-50', !aplicaCalendario);
    evitaCal.nextElementSibling?.classList.toggle('cursor-not-allowed', !aplicaCalendario);
  }

  // Re-renderizar grade
  renderizarGrade();
  atualizarBotao();
}

for (const b of modalityBtns) {
  b.addEventListener('click', () => {
    const mod = b.dataset.modalidade;
    if (mod) setModalidadeHero(mod);
  });
}

// Sincronizar select do gerador com hero
selectMod.addEventListener('change', () => {
  setModalidadeHero(selectMod.value);
});

function atualizarSelecaoInfo(): void {
  selecaoInfo.textContent = `${selecionadas.size} dezena(s) selecionada(s)`;
}

function renderizarGrade(): void {
  const mod = selectMod.value;
  const dezenas = dezenasDoUniverso(mod as ModalidadeId);
  grade.innerHTML = '';
  selecionadas.clear();

  const isLotomania = mod === 'lotomania';

  for (const d of dezenas) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `number-btn${isLotomania ? ' number-btn--lotomania' : ''}`;
    b.textContent = pad2(d);
    b.dataset.value = String(d);
    b.setAttribute('aria-label', `Dezena ${pad2(d)}`);
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      if (selecionadas.has(d)) {
        selecionadas.delete(d);
        b.classList.remove('selected');
        b.setAttribute('aria-pressed', 'false');
      } else {
        selecionadas.add(d);
        b.classList.add('selected');
        b.setAttribute('aria-pressed', 'true');
      }
      atualizarSelecaoInfo();
    });
    grade.appendChild(b);
  }
}

function atualizarBotao(): void {
  const mod = selectMod.value;
  const regras = modalidadePorId(mod as ModalidadeId);
  const min = regras.minDezenas;
  const selectedCount = selecionadas.size;

  // Botão habilitado se:
  // - seleção automática ligada (completa automaticamente), OU
  // - seleção manual >= mínimo, OU
  // - pool vazio mas auto ligado (será preenchido com universo)
  const autoOn = autoSelecionar.checked;
  const hasMinManual = selectedCount >= min;
  const canGenerate = autoOn || hasMinManual;

  const remaining = selectedCount < min ? min - selectedCount : 0;
  btn.textContent = `Gerar ${qInput.value} jogo${Number(qInput.value) > 1 ? 's' : ''}${remaining > 0 ? ` (faltam ${remaining} dezenas)` : ''}`;
  btn.disabled = !canGenerate;
}

function criarGameCard(
  dezenas: number[],
  modalidade: string,
  isHero: boolean,
  index: number,
): HTMLElement {
  const card = document.createElement('div');
  card.className = `game-card${isHero ? ' game-card--hero' : ''}`;

  // Header
  const header = document.createElement('div');
  header.className = 'game-header';
  const spanIndex = document.createElement('span');
  spanIndex.className = 'game-title';
  spanIndex.textContent = `Jogo ${index}`;
  const spanMod = document.createElement('span');
  spanMod.className = 'game-badge';
  spanMod.textContent = modalidade.toUpperCase();
  header.appendChild(spanIndex);
  header.appendChild(spanMod);
  card.appendChild(header);

  // Dezenas - bolas individuais
  const dezenasDiv = document.createElement('div');
  dezenasDiv.className = 'game-numbers';
  for (const dezena of dezenas) {
    const ball = document.createElement('span');
    ball.className = 'result-ball';
    ball.textContent = pad2(dezena);
    dezenasDiv.appendChild(ball);
  }
  card.appendChild(dezenasDiv);

  // Actions
  const actions = document.createElement('div');
  actions.className = 'game-actions';

  const btnCopy = criarBotaoAcao(
    'copy',
    'Copiar dezenas',
    '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>',
  );
  const btnDownload = criarBotaoAcao(
    'download',
    'Baixar imagem',
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line>',
  );
  const btnShare = criarBotaoAcao(
    'share',
    'Compartilhar',
    '<circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="19" r="3"></circle><line x1="21" y1="21" x2="15" y2="15"></line>',
  );
  const btnTxt = criarBotaoAcao(
    'txt',
    'Baixar TXT',
    '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline>',
  );

  actions.appendChild(btnCopy);
  actions.appendChild(btnDownload);
  actions.appendChild(btnShare);
  actions.appendChild(btnTxt);
  card.appendChild(actions);

  return card;
}

function criarBotaoAcao(action: string, label: string, svgPath: string): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn-ghost btn-sm';
  btn.setAttribute('data-action', action);
  btn.setAttribute('aria-label', label);
  btn.innerHTML = `
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${svgPath}</svg>
    ${label}
  `;
  return btn;
}

async function gerarImagemJogos(jogos: number[][], modalidade: string): Promise<Blob | null> {
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const regras = modalidadePorId(modalidade as ModalidadeId);
    // TypeScript narrows ctx after the null check above
    const context = ctx as CanvasRenderingContext2D;
    const padding = 40;
    const cellSize = 48;
    const gap = 8;
    const cols = regras.dezenasSorteadas;
    const rows = jogos.length;

    canvas.width = padding * 2 + cols * cellSize + (cols - 1) * gap;
    canvas.height = padding * 2 + rows * cellSize + (rows - 1) * gap;

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    context.font = 'bold 16px system-ui, sans-serif';
    context.fillStyle = '#1f2937';
    context.textAlign = 'center';
    context.fillText(`Jogo na Hora — ${modalidade.toUpperCase()}`, canvas.width / 2, 28);

    context.font = '14px system-ui, sans-serif';
    context.fillStyle = '#6b7280';
    context.fillText(new Date().toLocaleDateString('pt-BR'), canvas.width / 2, 48);

    for (let r = 0; r < rows; r++) {
      const row = jogos[r]!;
      for (let c = 0; c < cols; c++) {
        const x = padding + c * (cellSize + gap);
        const y = padding + 50 + r * (cellSize + gap);
        const dezena = row[c]!;

        context.fillStyle = r % 2 === 0 ? '#f3f4f6' : '#ffffff';
        context.fillRect(x, y, cellSize, cellSize);

        context.strokeStyle = '#d1d5db';
        context.strokeRect(x, y, cellSize, cellSize);

        context.fillStyle = '#1f2937';
        context.font = 'bold 18px system-ui, sans-serif';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(String(dezena).padStart(2, '0'), x + cellSize / 2, y + cellSize / 2);
      }
    }

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.9);
    });
  } catch {
    return null;
  }
}

function baixarBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function copiarTexto(texto: string): void {
  navigator.clipboard.writeText(texto).then(() => {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = 'Copiado!';
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2000);
  });
}

type GenerationMode = 'quick' | 'advanced';

function resolveCandidatePool(
  modalidade: ModalidadeId,
  mode: GenerationMode,
  selected: readonly number[],
  autoSelect: boolean,
): number[] {
  const regras = modalidadePorId(modalidade);
  const minDezenas = regras.minDezenas;
  const universo = dezenasDoUniverso(modalidade);

  if (mode === 'quick') {
    // Modo rápido: sempre usa universo completo, ignora seleção manual
    return universo;
  }

  // Modo avançado
  const marcadas = [...selected].sort((a, b) => a - b);
  if (marcadas.length >= minDezenas) {
    return marcadas;
  }
  if (autoSelect) {
    return universo;
  }
  // Sem seleção suficiente e auto desligado - erro será tratado no chamador
  return marcadas;
}

async function executarSorteio(
  q: number,
  targetContainer: HTMLElement,
  isHero: boolean,
  mode: GenerationMode = 'advanced',
): Promise<void> {
  const mod = selectMod.value;

  // Regras e validação dentro do try para que qualquer erro reabilite o botão
  let regras: ReturnType<typeof modalidadePorId>;
  let minDezenas: number;
  try {
    regras = modalidadePorId(mod as ModalidadeId);
    minDezenas = regras.minDezenas;
  } catch (err) {
    const alertDiv = document.createElement('div');
    alertDiv.className = 'alert alert-error';
    alertDiv.setAttribute('role', 'alert');
    const content = document.createElement('div');
    content.className = 'alert-content';
    const p = document.createElement('p');
    p.className = 'alert-message';
    p.textContent = `Modalidade inválida: ${mod}.`;
    content.appendChild(p);
    alertDiv.appendChild(content);
    targetContainer.appendChild(alertDiv);
    return;
  }

  // Resolver pool de candidatas baseado no modo
  const dezenasMarcadas = resolveCandidatePool(
    mod as ModalidadeId,
    mode,
    Array.from(selecionadas),
    autoSelecionar.checked,
  );

  // Validar pool mínimo (apenas para modo avançado; modo rápido sempre tem universo)
  if (mode === 'advanced' && dezenasMarcadas.length < minDezenas && !autoSelecionar.checked) {
    const alertDiv = document.createElement('div');
    alertDiv.className = 'alert alert-error';
    alertDiv.setAttribute('role', 'alert');
    const content = document.createElement('div');
    content.className = 'alert-content';
    const p = document.createElement('p');
    p.className = 'alert-message';
    p.textContent = `Selecione pelo menos ${minDezenas} dezenas ou marque "Seleção automática" para completar.`;
    content.appendChild(p);
    alertDiv.appendChild(content);
    targetContainer.appendChild(alertDiv);
    return;
  }

  const originalBtn = isHero ? btnSorteioHero : btn;
  const originalHTML = originalBtn?.innerHTML;
  if (originalBtn) {
    originalBtn.disabled = true;
    originalBtn.innerHTML = `
      <span class="spinner" aria-hidden="true"></span>
      Gerando...
    `;
  }

  const progressContainer = document.createElement('div');
  progressContainer.className = 'progress-container';
  progressContainer.innerHTML = `
    <div class="progress-bar" role="progressbar" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100">
      <div class="progress-fill" style="width: 0%"></div>
    </div>
    <p class="progress-text">Iniciando...</p>
  `;
  targetContainer.appendChild(progressContainer);

  const progressFill = progressContainer.querySelector('.progress-fill') as HTMLElement;
  const progressText = progressContainer.querySelector('.progress-text') as HTMLElement;

  const onProgress = (progress: ProgressData) => {
    if (progressFill) progressFill.style.width = `${progress.progress}%`;
    if (progressText) progressText.textContent = progress.message;
  };

  try {
    // Carregar dados: usar base URL para funcionar tanto em desenvolvimento local
    // quanto em produção com base path (ex: /Projeto-Loteria/)
    const baseRaw = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
    const base = baseRaw ? `${baseRaw}/` : '/';
    const dataUrl = `${base}data/${mod}.json`;
    const loadResult: LoadResult<{
      concursos: { concurso: number; dezenas: number[]; data?: string }[];
    }> = await loadData(dataUrl, mod);
    if (!loadResult.ok || !loadResult.data) {
      throw new Error(loadResult.error || 'Falha ao carregar dados');
    }
    const concursos = loadResult.data.concursos.map((c) => c.dezenas);

    // Extrair último concurso e data para exibição (GEN-03)
    const ultimoConcurso = loadResult.data.concursos[loadResult.data.concursos.length - 1];

    // Modo rápido usa E1 (frequência histórica); modo avançado usa estratégia selecionada
    const estrategiaGeracao =
      mode === 'quick'
        ? 'E1'
        : estrategia.value === 'combinado'
          ? ['E1', 'E3', 'E4']
          : estrategia.value;

    const resultado = await generate(
      {
        modalidade: mod as ModalidadeId,
        dezenasMarcadas,
        opcoes: {
          estrategia: estrategiaGeracao,
          filtros: mode === 'quick' ? false : filtros.checked, // E4 não faz sentido com q=1
          diversificar: mode === 'quick' ? false : diversificar.checked,
          evitaCal: evitaCal.checked,
          padroes: (document.getElementById('padroes') as HTMLInputElement)?.checked ?? false,
          janela: Math.max(1, Number(janela.value) || 100),
        },
        quantidade: q,
        historico: concursos,
        seed: newSeed(),
        ...(ultimoConcurso !== undefined
          ? {
              ultimoConcurso: ultimoConcurso.concurso,
              ultimoConcursoData: ultimoConcurso.data,
            }
          : {}),
      },
      onProgress,
    );

    progressContainer.style.display = 'none';

    const lista = resultado.games;

    if (!lista || lista.length === 0) {
      const alertDiv = document.createElement('div');
      alertDiv.className = 'alert alert-error';
      alertDiv.setAttribute('role', 'alert');
      const content = document.createElement('div');
      content.className = 'alert-content';
      const p = document.createElement('p');
      p.className = 'alert-message';
      p.textContent =
        'Não foi possível gerar jogos com as configurações selecionadas. Tente desativar filtros ou escolher outra estratégia.';
      content.appendChild(p);
      alertDiv.appendChild(content);
      targetContainer.appendChild(alertDiv);
      meta.textContent = '';
      return;
    }

    targetContainer.innerHTML = '';
    ultimosJogos = lista.map((g: GameResult) => g.dezenas);

    for (let gi = 0; gi < lista.length; gi++) {
      const g = lista[gi] as GameResult;
      const dezenas = g.dezenas;
      const texto = dezenas.map((d: number) => pad2(d)).join(' - ');
      const card = criarGameCard(dezenas, mod, isHero, gi + 1);
      targetContainer.appendChild(card);

      // Bind actions
      card
        .querySelector('[data-action="copy"]')
        ?.addEventListener('click', () => copiarTexto(texto));
      card.querySelector('[data-action="download"]')?.addEventListener('click', async () => {
        const blob = await gerarImagemJogos(ultimosJogos, mod);
        if (blob) baixarBlob(blob, `jogo-na-hora-${mod}-${Date.now()}.jpg`);
      });
      card.querySelector('[data-action="share"]')?.addEventListener('click', async () => {
        const textoCompartilhamento = `Jogo na Hora — ${mod}:\n${ultimosJogos.map((j) => j.map((d) => pad2(d)).join(' - ')).join('\n')}`;
        const blob = await gerarImagemJogos(ultimosJogos, mod);
        if (blob && navigator.share && navigator.canShare) {
          const arquivo = new File([blob], 'jogo-na-hora.jpg', { type: 'image/jpeg' });
          if (navigator.canShare({ files: [arquivo] })) {
            try {
              await navigator.share({
                title: 'Jogo na Hora',
                text: textoCompartilhamento,
                files: [arquivo],
              });
              return;
            } catch {
              // fallback
            }
          }
        }
        window.open(
          `https://wa.me/?text=${encodeURIComponent(textoCompartilhamento)}`,
          '_blank',
          'noopener,noreferrer',
        );
      });
      card.querySelector('[data-action="txt"]')?.addEventListener('click', () => {
        const conteudo = `Jogo na Hora\nModalidade: ${mod}\nDezenas:\n${ultimosJogos.map((j) => j.map((d) => pad2(d)).join(' - ')).join('\n')}\n\nAviso: toda combinação tem a mesma probabilidade de sorteio.`;
        const blob = new Blob([conteudo], { type: 'text/plain;charset=utf-8' });
        baixarBlob(blob, `jogo-na-hora-${mod}-${Date.now()}.txt`);
      });
    }

    if (!isHero) {
      let metaText = `Janela: ${resultado.meta.janela} concursos · Taxa de aceitação dos filtros: ${(resultado.meta.taxaAceitacao * 100).toFixed(1)}%`;
      const ativas = resultado.meta.estrategiasAtivas?.length
        ? ` | Estratégias ativas: ${resultado.meta.estrategiasAtivas.join(', ')}`
        : '';
      metaText += ativas;
      // C-04: aviso de que taxa de aceitação é métrica de processamento, não probabilidade de prêmio
      metaText += ' (métrica de processamento, não probabilidade de prêmio)';
      // GEN-03: informar último concurso e data utilizados
      if (resultado.meta.ultimoConcurso) {
        metaText += ` | Último concurso: ${resultado.meta.ultimoConcurso} (${resultado.meta.ultimaData})`;
      }
      if (resultado.meta.historicoDisponivel === false) {
        metaText += ' | Sem histórico disponível (modo uniforme)';
      }
      if (resultado.meta.fallback && resultado.meta.fallback.length > 0) {
        const detalhes = resultado.meta.fallback
          .map((f: FallbackInfo) => `${f.removidos.join(', ')} (${f.motivo})`)
          .join('; ');
        metaText += ` ⚠️ Fallback: ${detalhes}`;
      }
      meta.textContent = metaText;

      const timestamp = new Date().toISOString();
      for (const g of lista) {
        addHistory({
          id: `${mod}-${timestamp}-${g.dezenas.join(',')}`,
          modalidade: mod,
          dezenas: g.dezenas,
          timestamp,
        });
      }
      renderizarHistorico();

      // Scroll para resultado
      out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  } catch (err) {
    // Esconde progresso em caso de erro
    progressContainer.style.display = 'none';

    const alertDiv = document.createElement('div');
    alertDiv.className = 'alert alert-error';
    alertDiv.setAttribute('role', 'alert');
    const content = document.createElement('div');
    content.className = 'alert-content';
    const p = document.createElement('p');
    p.className = 'alert-message';
    p.textContent = (err as Error).message;
    content.appendChild(p);
    alertDiv.appendChild(content);
    targetContainer.replaceChildren(alertDiv);
    if (!isHero) meta.textContent = '';
  } finally {
    // Limpa container de progresso
    progressContainer.remove();

    if (originalBtn) {
      originalBtn.disabled = false;
      originalBtn.innerHTML = originalHTML || '';
      if (!isHero) atualizarBotao();
    }
  }
}

function renderizarHistorico(): void {
  const historico = loadHistory();
  if (historico.length === 0) {
    historicoVazio.hidden = false;
    historicoLista.innerHTML = '';
    return;
  }
  historicoVazio.hidden = true;
  historicoLista.innerHTML = '';
  for (const item of historico.slice().reverse()) {
    const li = document.createElement('li');
    li.className = 'history-item';
    const texto = item.dezenas.map((d: number) => pad2(d)).join(' - ');

    const spanMod = document.createElement('span');
    spanMod.className = 'history-modalidade';
    spanMod.textContent = item.modalidade.toUpperCase();
    li.appendChild(spanMod);

    const spanDez = document.createElement('span');
    spanDez.className = 'history-dezenas';
    spanDez.textContent = texto;
    li.appendChild(spanDez);

    const timeEl = document.createElement('time');
    timeEl.className = 'history-time';
    timeEl.setAttribute('datetime', item.timestamp);
    timeEl.textContent = new Date(item.timestamp).toLocaleString('pt-BR');
    li.appendChild(timeEl);

    historicoLista.appendChild(li);
  }
}

btnLimparGrade.addEventListener('click', () => {
  selecionadas.clear();
  for (const el of grade.querySelectorAll('.number-btn')) {
    el.classList.remove('selected');
    el.setAttribute('aria-pressed', 'false');
  }
  atualizarSelecaoInfo();
});

btnSelecionarTodos.addEventListener('click', () => {
  const mod = selectMod.value as ModalidadeId;
  const universo = dezenasDoUniverso(mod);
  // "Marcar todos" seleciona o universo inteiro de candidatas (pool completo)
  // O gerador escolherá apenas minDezenas por jogo
  for (const dezena of universo) {
    selecionadas.add(dezena);
  }
  for (const el of grade.querySelectorAll('.number-btn')) {
    const btnEl = el as HTMLElement;
    const valor = Number(btnEl.dataset.value);
    if (selecionadas.has(valor)) {
      btnEl.classList.add('selected');
      btnEl.setAttribute('aria-pressed', 'true');
    }
  }
  atualizarSelecaoInfo();
});

btnCompartilharSelecao?.addEventListener('click', () => {
  const nums = Array.from(selecionadas)
    .sort((a, b) => a - b)
    .map((d) => pad2(d))
    .join(' - ');
  const texto = `Jogo na Hora — ${selectMod.value}: ${nums || 'nenhuma dezena selecionada'}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener,noreferrer');
});

btnLimparHistorico.addEventListener('click', () => {
  clearHistory();
  renderizarHistorico();
});

// Função para atualizar estado do checkbox E4 baseado na quantidade
function atualizarCheckboxE4(): void {
  const q = Math.max(1, Math.min(10, Number(qInput.value) || 3));
  // E4 não faz sentido com q=1 (não há diversificação entre 1 jogo)
  if (q <= 1) {
    diversificar.checked = false;
    diversificar.disabled = true;
    if (diversificar.nextElementSibling) {
      diversificar.nextElementSibling.classList.add('opacity-50', 'cursor-not-allowed');
      // Adicionar tooltip/título explicativo
      (diversificar.nextElementSibling as HTMLElement).title =
        'E4 requer 2 ou mais jogos para diversificar o lote';
    }
  } else {
    diversificar.disabled = false;
    if (diversificar.nextElementSibling) {
      diversificar.nextElementSibling.classList.remove('opacity-50', 'cursor-not-allowed');
      (diversificar.nextElementSibling as HTMLElement).title = '';
    }
  }
}

// Atualizar E4 quando quantidade mudar
qInput.addEventListener('input', () => {
  atualizarBotao();
  atualizarCheckboxE4();
});

const outAvancado = document.getElementById('resultado-avancado') as HTMLElement;
if (btn) {
  btn.addEventListener('click', () =>
    executarSorteio(
      Math.max(1, Math.min(10, Number(qInput.value) || 3)),
      outAvancado,
      false,
      'advanced',
    ),
  );
}

// Inicializar estado do E4
atualizarCheckboxE4();

// Hero: sortear 1 jogo e mostrar no hero-result
// Modo rápido: usa universo completo + estratégia E1 (frequência histórica)
if (btnSorteioHero) {
  btnSorteioHero.addEventListener('click', () => {
    executarSorteio(1, heroResult, true, 'quick');
    heroResult.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

btnCopiarPix?.addEventListener('click', () => {
  copiarTexto('72af7962-0cf1-4f88-8d0f-1c4a58bcde4b');
  if (btnCopiarPix) {
    btnCopiarPix.textContent = 'Copiado!';
    setTimeout(() => {
      if (btnCopiarPix) btnCopiarPix.textContent = 'Copiar';
    }, 2000);
  }
});

// Lead form removido: coleta de email sem integração funcional (ver correcoes.md §6).
// Dados disponíveis em /dados.

// Carregar estatísticas do Hero (concursos analisados, última atualização)
atualizarHeroStats();

// Inicializar modalidade ativa baseada na URL ou padrão
const urlModalidade = params.get('modalidade');
if (urlModalidade && MODALIDADES_VALIDAS.includes(urlModalidade as ModalidadeId)) {
  setModalidadeHero(urlModalidade);
} else {
  setModalidadeHero('mega-sena');
}
