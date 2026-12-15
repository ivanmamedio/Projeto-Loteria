# Plano de correções — Jogo na Hora (Projeto-Loteria)

Revisão feita em 12/12/2026 a partir do `.zip` enviado (código-fonte, testes, workflows, `dist/` e dados). **Atualizado em 14/12/2026** com uma revisão aprofundada de todo o código de cálculo (seção J), validada numericamente contra o `scipy`. O objetivo deste documento é listar **tudo** o que precisa ser corrigido ou melhorado, em ordem de prioridade, com evidência, correção sugerida e como validar.

## Como ler este documento

**Prioridades**

| Nível | Significado |
|---|---|
| **P0** | Quebra funcionalidade, entrega resultado errado ou contradiz o que o site promete. Corrigir antes de divulgar mais o projeto. |
| **P1** | Risco real (segurança, manutenção, confiabilidade) ou inconsistência importante. |
| **P2** | Qualidade de código, testes, documentação. |
| **P3** | Polimento. |

**O que foi verificado de fato (executado)**
- Leitura do código de domínio: RNG, amostragem, regras, gerador, filtros, pesos, diversificação (E4).
- `npx vitest run`: 139 de 139 testes passam.
- `npx tsc --noEmit`: **5 erros de tipo** (ver F1).
- `npx biome check .`: sem problemas.
- `npm audit`: **6 vulnerabilidades** (1 crítica, 4 altas, 1 moderada).
- Simulações do gerador com os dados reais do projeto (aceitação do E3, Combinado, tamanho do jogo na Lotomania).
- Leitura dos workflows, `sw.js`, `_headers`, `sitemap.xml`, `robots.txt`, rotas `/api`, `Base.astro`, worker e trechos de `index.astro`.

- Revisão aprofundada do código de cálculo (seção J): `stats.ts`, `combinatorics.ts`, `probability.ts`, `validation.ts`, `backtest.ts`, `patterns.ts`, `fibonacci.ts`, `calibration.ts`, `adaptive-window.ts`, `simulated-annealing.ts`, `guards.ts`, `describe.ts`, com testes numéricos contra o `scipy`, Monte Carlo e simulação de dados aleatórios.

**O que NÃO foi revisado** (ver seção K): `etl/import.ts`, `etl/check.ts`, `scripts/generate-sri.js`, a maior parte das páginas `.astro`, e2e (Playwright não foi executado) e o site publicado ao vivo.

---

## Resumo executivo

| ID | Prioridade | Problema | Esforço |
|---|---|---|---|
| A1 | **P0** | Lotomania gera jogos de 20 dezenas (deveriam ser 50) | Baixo |
| A2 | **P0** | Lotomania aceita a dezena 100 (faixa válida é 0–99) | Baixo |
| A3 | **P0** | Fallback silencioso: o usuário pede Combinado e recebe só E1 (ou E0), sem aviso | Médio |
| B1 | **P0** | Site diz "dados oficiais Caixa", mas a fonte é o LotoAgora | Baixo–Médio |
| B8 | **P0** | Links `/metodologia#e0…` apontam para página que não existe (404) | Médio |
| C1 | **P0** | Passo de commit do `update-data.yml` provavelmente falha (`bad substitution`) | Baixo |
| C2 | **P0** | Commit feito com `GITHUB_TOKEN` não dispara o deploy: site não republica após atualização de dados | Baixo |
| D2 | **P0** | `/api/*` é estático no build: página `/validacao` quebrada em produção | Médio |
| D4 | **P0** | `sitemap.xml` e `robots.txt` apontam para `example.com` | Baixo |
| H1 | **P0** | `UNLICENSED` + sem `LICENSE`, mas o site diz "código aberto" | Baixo |
| A4 | P1 | Faixa da soma dos quadrados mal calibrada (variância errada) | Médio |
| A5 | P1 | `maxPorFaixa` checado duas vezes com fórmulas conflitantes | Baixo |
| A6 | P1 | E1/E2 incluem pesos de padrões não documentados | Médio |
| B7 / E1 | P1 | "Zero coleta/sem tracking" vs. Google Fonts | Baixo |
| C3 | P1 | Cron do `update-data` desalinhado com os dias de sorteio | Baixo |
| D1 | P1 | `favicon.svg` não existe; `cache.addAll` do Service Worker falha | Baixo |
| D3 | P1 | `_headers` não funciona no GitHub Pages (CSP e demais headers inexistentes) | Médio |
| D5 | P1 | CI não roda `tsc`; 5 erros de tipo passam despercebidos | Baixo |
| D6 | P1 | Deploy não depende de testes | Baixo |
| D8 | P1 | Vulnerabilidades no `npm audit` | Médio |
| F1 | P1 | Corrigir os 5 erros de tipo | Baixo |
| J1 | **P0** | p-valor do qui-quadrado em `stats.ts` retorna 0 ou 1 (a página de estatísticas publica valores errados) | Baixo |
| J2 | **P0** | O teste de uniformidade usa o χ² de Pearson sem correção de população finita (referência errada, principalmente na Lotofácil) | Baixo |
| J3 | **P0** | Outras duas implementações de p-valor (`backtest.ts`, `simulador.astro`) são inválidas: valor quase constante | Baixo |
| J4 | **P0** | "Probabilidade do jogo" exibida (`describe.ts`) está errada para apostas acima do mínimo e na Lotomania | Baixo |
| J5 | P1 | "Validação honesta" classifica dados 100% aleatórios como "anomalias fortes" em ~30–37% dos casos | Médio |
| J6 | P1 | Janela adaptativa, calibração e BMA usam verossimilhança inválida; a janela "ótima" é sempre 500 | Médio |
| J7 | P1 | `patternFilter` tem condições vazias e um gargalo de desempenho; fatores de padrão se contradizem | Médio |
| J8 | P1 | Backtest sem poder estatístico e com contagem incorreta | Médio |
| J9 | P1 | `guards.ts` não é usado e contém condição errada | Baixo |
| restantes | P2/P3 | Ver seções abaixo | — |

---

## A. Lógica do gerador

### A1 — Lotomania gera jogos de 20 dezenas  `P0`
**Problema.** O worker chama `generateGames({ modalidade, dezenasMarcadas, opcoes }, ...)` **sem** `tamanhoAposta`. Em `generate-modules/index.ts` o tamanho padrão é `modalidade.dezenasSorteadas`, que na Lotomania é **20**, e não 50. Confirmei: `generateGames` da Lotomania sem `tamanhoAposta` devolve jogos com 20 dezenas (`meta.tamanhoAposta: 20`). Pelas regras da modalidade, a aposta é sempre de 50 dezenas.

**Correção.**
```ts
// generate-modules/index.ts
const tamanho = request.tamanhoAposta ?? modalidade.minDezenas;
```
`minDezenas` vale 6 / 15 / 5 / 50, que é o padrão correto em todas as modalidades. Garantir também no worker e no front que o tamanho enviado respeita `minDezenas`–`maxDezenas`.

**Validar.** Teste unitário: para cada modalidade, sem `tamanhoAposta`, `jogo.dezenas.length === modalidade.minDezenas`.

### A2 — Lotomania aceita a dezena 100  `P0`
**Problema.** `parse-request.ts` e `generate-modules/index.ts` usam `modalidade.universo` (100) como limite máximo. A faixa válida é 0–99. Confirmei que `parseRequest` aceita `100`.

**Correção.** Usar as funções que já existem em `rules.ts`:
```ts
const min = minUniverso(modalidade.id);
const max = maxUniverso(modalidade.id);
n >= min && n <= max
```
Revisar também `filters.ts` (`minUniverso(N)` / `maxUniverso(N)` inferem Lotomania por `N === 100`; passar o id da modalidade em vez de deduzir pelo tamanho).

**Validar.** Teste: `parseRequest({ modalidade: 'lotomania', dezenasMarcadas: [..., 100] })` deve lançar erro. O mesmo para Mega-Sena com 0 e 61, Lotofácil com 26, Quina com 81.

### A3 — Fallback silencioso  `P0`
**Problema.** Quando os filtros ou o E4 não conseguem gerar jogos, `generateGames` chama a si mesma removendo E3/E4 (até `_fallbackDepth` 2) e só emite `console.warn`. Medido com dados reais, Lotomania + Combinado (E1+E3+E4) + 5 jogos: `fallbackDepth: 2`, `estrategiasAtivas: ['E1']`, `taxaAceitacao: 1.0`. A UI (`index.astro` ~linha 1469) mostra só "Janela" e "Taxa de aceitação", então o usuário vê **100%** e acredita que recebeu o Combinado. O `fallbackDepth` e `estrategiasAtivas` chegam ao front mas não são exibidos. Isso contradiz diretamente o posicionamento de transparência.

O teste `generateGames works with Lotofácil combined strategy` também dispara esses warnings e passa mesmo assim: o teste não detecta o problema.

**Correção.**
1. Retornar no `meta` um campo explícito, por exemplo:
   ```ts
   fallback: { aplicado: boolean; removidos: Array<'E3' | 'E4' | 'calendario'>; motivo: string }
   ```
2. Exibir na UI, de forma visível, algo como: "Os filtros de equilíbrio (E3) e a diversificação (E4) não puderam ser aplicados com esta configuração; o lote foi gerado só com E1."
3. Exibir sempre `estrategiasAtivas` (as que foram realmente aplicadas), não as pedidas.
4. Reportar a taxa de aceitação da tentativa original, não a do fallback.
5. Opcional: "modo estrito" (`opcoes.estrito = true`) que lança erro em vez de relaxar.
6. Investigar por que o E4 falha na Lotomania. O pool pedido é `max(50, 30*q)` com até 10.000 tentativas e a aceitação do E3 sem histórico é ~5,7% (A4); o `patternFilter` com histórico provavelmente reduz mais. Instrumentar para saber qual filtro rejeita mais.
7. A mensagem "Fallback final: sem limite de profundidade" em comentário não bate com o código (há limite). Alinhar.

**Validar.** Testes que afirmem `meta.fallback.aplicado === false` nos cenários normais e `true` nos cenários forçados. Os testes existentes de Combinado devem passar a asserir isso.

### A4 — Faixa da soma dos quadrados mal calibrada  `P1`
**Problema.** Em `filtrosEquilibrio` (`domain/filters.ts`), a variância da soma dos quadrados é aproximada por `k · 2σ⁴`, que é a fórmula de uma distribuição normal de média zero. Para uma uniforme em `[0, N]`, `Var(X²) = 4N⁴/45`, ou seja, cerca de 6 vezes maior que `2σ⁴`. Também falta a correção de população finita (amostragem sem reposição). O intervalo rotulado como "80%" é, na prática, bem mais estreito.

Efeito medido (20.000 sorteios uniformes, seed 42, todos os filtros do E3 sem histórico):

| Modalidade | Aceitação do E3 |
|---|---|
| Mega-Sena | 24,5% |
| Lotofácil | 17,4% |
| Quina | 33,2% |
| Lotomania | **5,7%** |

A aceitação baixa na Lotomania é o que alimenta os fallbacks de A3.

**Correção.** Em vez de aproximação analítica, calibrar por simulação/enumeração offline: gerar os quantis reais de soma, soma dos quadrados e pares/ímpares por modalidade (script em `etl/` ou `scripts/`) e guardar como constantes versionadas. Documentar o nível de cobertura realmente obtido.

**Validar.** Teste estatístico: aceitação de sorteios uniformes pelo E3 dentro de uma faixa-alvo documentada (por exemplo, 50–70% por modalidade) para que mudanças futuras não quebrem a taxa.

### A5 — `maxPorFaixa` verificado duas vezes, com fórmulas diferentes  `P1`
**Problema.** `verificaFiltros` usa `filtros.maxPorFaixa = ceil(k/faixas) + ceil(sqrt(k/faixas))` e, logo depois, `createFilterChecker` (`generate-modules/filters.ts`) aplica outra checagem com `ceil(k/faixas) + 1`. A segunda é mais restritiva e vence silenciosamente: na Lotofácil e na Lotomania o limite efetivo é **6**, não **8**.

**Correção.** Manter uma única fonte (`filtrosEquilibrio`) e remover o bloco duplicado em `createFilterChecker`.

### A6 — E1/E2 incluem pesos de padrões não documentados  `P1`
**Problema.** (Ver também J7.) Em `generate-modules/weights.ts`, quando há histórico e o E0 não está ativo (ou seja, em E1/E2), os pesos são multiplicados por `patternWeights` (Fibonacci, BMA opcional). A home descreve o E1 como "prioriza dezenas que mais saíram"; a metodologia só trata Fibonacci como análise "educativa". O E1 real não é frequência pura.

**Correção (escolher uma).**
- Documentar na metodologia e na home exatamente quais fatores compõem os pesos de E1/E2; ou
- Remover `patternWeights` de E1/E2 e deixá-lo como opção separada e nomeada.

### A7 — Interpretação de estratégias frágil  `P2`
**Problema.** `generateGames` aceita dezenas de aliases (`estrategia`, `strategy`, `metodo`, `mode`, `E`; flags `E0`, `e0`, `frequentes`…) e usa `t.includes('e1')` / `includes('e3')`, que casa por substring. A combinação `usarE0 = temEstrategia ? e0 || (!e1 && !e2) : true` é difícil de raciocinar (por exemplo, E3 sozinho liga os pesos "E0").

**Correção.** Normalizar logo na entrada para um objeto tipado:
```ts
type Estrategia = { pesos: 'uniforme' | 'frequencia' | 'atraso'; filtros: boolean; diversificar: boolean; evitaCalendario: boolean };
```
e remover os aliases não usados pela UI.

### A8 — `sampleWeighted` pode devolver menos de `k` itens  `P2`
**Problema.** Itens com `peso <= 0` são ignorados; se sobrarem menos de `k`, o retorno vem curto sem erro. Além disso `NaN <= 0` é falso, então um peso `NaN` gera `key = NaN` e quebra a ordenação.

**Correção.** Validar pesos com `!(peso > 0)` (cobre `NaN`), e lançar erro (ou completar com uniforme) se `items.length < k`.

### A9 — Código antigo em `sampling.ts`  `P2`
- `sampleWeightedSort` está `@deprecated`, tem bug (`(weights[i] ?? 1) || 1` transforma peso 0 em 1) e não é usada: remover.
- O comentário de `sampleWeighted` fala em "heap/O(n log k)", mas o código ordena tudo (O(n log n)): corrigir o comentário.

### A10 — Evita calendário não faz nada em Lotofácil/Lotomania  `P2`
**Problema.** `createFilterChecker` só aplica o filtro quando `universo > 31`. A opção continua visível na UI para as quatro modalidades.

**Correção.** Desabilitar (ou esconder) a opção nessas modalidades, com texto explicando o motivo.

### A11 — E4: semente arbitrária e pool pequeno  `P3`
`diversifyGreedy` começa sempre com `candidatos[0]`, que é arbitrário, e o pool é `max(50, 30·q)`. Melhor começar pelo candidato mais "central" ou testar várias sementes e ficar com o lote de maior distância mínima. Também documentar que a "distância de Hamming" do site equivale a `k − sobreposição` quando todos os jogos têm o mesmo tamanho (o código usa sobreposição).

### A12 — UI não permite apostas com mais dezenas que o mínimo  `P2 (decisão de produto)`
As regras permitem 7–20 dezenas na Mega-Sena, 16–20 na Lotofácil e 6–15 na Quina, mas a UI nunca envia `tamanhoAposta`. Decidir: ou adicionar o seletor "dezenas por jogo" (mostrando o custo real, que é `C(n,k) × preço`), ou deixar claro no site que o gerador só cria apostas simples.

### A13 — IDs e meta  `P3`
- `id` do jogo usa `new Date().toISOString()`: não é determinístico mesmo com seed. Se a reprodutibilidade for uma promessa, derivar o id da seed + índice.
- Seed de 32 bits (mulberry32): suficiente para uso descritivo, mas documentar que **não é criptográfico**.

---

## B. Transparência e coerência entre site, docs e código

### B1 — "Dados oficiais Caixa" vs. fonte real  `P0`
**Problema.** O site afirma "Dados oficiais CAIXA" e "importados diretamente das fontes oficiais". O ETL baixa de `lotoagora.com.br/downloads/` e os JSONs trazem `"source": "LotoAgora (derivado da CAIXA)"`.

**Correção (escolher).**
- Trocar o texto para "derivados dos resultados da CAIXA, via LotoAgora" em home, `/dados`, `/sobre` e `llms.txt`; ou
- Usar a API da CAIXA como fonte principal (o próprio código cita `servicebus3.caixa.gov.br/portaldeloterias/api/`) com LotoAgora como contingência; ou
- Manter LotoAgora e validar os últimos N concursos contra a API oficial a cada atualização, falhando o workflow se divergirem.

### B2 — Cópia do card "Combinado"  `P1`
"Recomendado" / "Melhor para bolões sérios" sugere superioridade, o que contradiz "nenhuma estratégia aumenta a chance de ganhar". Trocar por algo neutro (por exemplo, "Configuração mais completa").

### B3 — Benefício do E3 precisa de nuance  `P2`
"Evita dias 1–31 → reduz chance de dividir prêmio" só vale para o filtro de calendário (e só em Mega-Sena e Quina). Os filtros de par/ímpar/soma deixam os jogos parecidos com o que muita gente já considera "equilibrado". Separar os dois efeitos no texto e na metodologia.

### B4 — Contadores da home como "Carregando…"  `P2`
"Concursos analisados" aparece como "Carregando…" no HTML estático. Calcular no build a partir dos JSONs, ou ter fallback visível quando o fetch falhar.

### B5 — PWA: "planejado" vs. "completo"  `P2`
O card de transparência diz "PWA planejado para próxima versão", mas `public/sw.js` se descreve como "PWA Completo" (e ainda tem comentários sobre push, background sync e periodic sync "futuro"). Alinhar o texto com a realidade (ver D1) e remover o que não existe.

### B6 — "Código aberto" vs. licença  `P0`
Ver H1.

### B7 — "Zero coleta / sem tracking" vs. Google Fonts  `P1`
Ver E1.

### B8 — Links para `/metodologia#e0…#e4#combinado` quebrados  `P0`
**Problema.** Os cards de estratégia na home apontam para `/Projeto-Loteria/metodologia#e0` etc. Não existe `src/pages/metodologia.astro` e o `dist/` não tem essa página: os links dão 404. Isso afeta justamente o argumento "fórmulas abertas (F1–F13)". Também faltam no menu as páginas `/simulador`, `/validacao` e `/probabilidade` (existem, mas ninguém chega a elas).

**Correção.**
- Criar `src/pages/metodologia.astro` renderizando `docs/metodologia.md` (ou convertê-lo), com âncoras `#e0`–`#e4`, `#combinado` e `F1`–`F13`.
- Adicionar "Metodologia" (e as ferramentas extras) ao menu e ao rodapé.
- Rodar um verificador de links no `dist/` no CI (por exemplo, `lychee`).

---

## C. Dados e pipeline (ETL e workflows)

### C1 — Passo de commit do `update-data.yml` provavelmente falha  `P0`
**Problema.** Dentro do bloco `run:` há:
```
- Trigger: ${github.event_name == 'schedule' && 'agendamento diário' || 'execução manual'}
```
Isso não é expressão do GitHub Actions (faltam as chaves duplas `${{ }}`); o bash tenta expandir e dá `bad substitution`, o que derruba o passo e, portanto, toda atualização automática. (Confirme rodando o workflow manualmente com `workflow_dispatch`.)

**Correção.**
```yaml
env:
  TRIGGER: ${{ github.event_name == 'schedule' && 'agendamento diário' || 'execução manual' }}
run: |
  git commit -m "chore(data): atualização automática

  - Trigger: ${TRIGGER}"
```

### C2 — Commit com `GITHUB_TOKEN` não dispara o deploy  `P0`
**Problema.** `deploy.yml` roda em `push` para `main`, mas pushes feitos com `GITHUB_TOKEN` não disparam outros workflows. Resultado: os dados são commitados e o site publicado continua com os JSONs antigos. O `echo "Deploy automático iniciado"` não corresponde ao que acontece.

**Correção (uma das duas).**
```yaml
# update-data.yml
permissions:
  contents: write
  actions: write
  issues: write
# ... depois do push:
- run: gh workflow run deploy.yml --ref main
  env:
    GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```
ou transformar `deploy.yml` em reutilizável (`workflow_call`) e chamá-lo no final do `update-data.yml`.

### C3 — Cron desalinhado com os sorteios  `P1`
`'0 1 * * 2,3,4,6'` roda às 01h UTC de terça, quarta, quinta e sábado, ou seja, **22h BRT de segunda, terça, quarta e sexta**. O comentário diz "terça, quarta, quinta, sábado". Considerando sorteios de segunda a sábado (Quina e Lotofácil), com Mega-Sena em terça/quinta/sábado e Lotomania em segunda/quarta/sexta, o ideal é rodar todas as noites de segunda a sábado:
```yaml
- cron: '0 1 * * 0,2,3,4,5,6'   # 22h BRT de sáb, seg, ter, qua, qui, sex
```
Considerar uma segunda tentativa tardia (por exemplo, 05h UTC) caso a fonte atrase, e corrigir o comentário.

### C4 — Concorrência e robustez do workflow  `P2`
- Adicionar `concurrency: { group: update-data, cancel-in-progress: false }`.
- Os `/label ...` no corpo das issues não fazem nada no GitHub; os labels precisam existir (criar `data-update-failure`, `data-validation-failure`, `automated`) ou remover a dependência.
- `git diff --quiet data/raw/` não detecta arquivos novos (não rastreados); usar `git status --porcelain`.

### C5 — Validação dos dados  `P1`
Conferir se `etl/check.ts` cobre (não li o arquivo): numeração de concursos contígua e sem duplicatas; datas crescentes; quantidade e faixa das dezenas por modalidade (Lotomania 0–99, 20 dezenas sorteadas); dezenas sem repetição dentro do concurso; "dados desatualizados" (último concurso muito antigo em relação ao calendário esperado); comparação do último concurso com uma segunda fonte (ver B1).

### C6 — Tamanho e duplicação dos dados  `P2`
- Os mesmos dados existem três vezes: `data/raw/*.csv` (~10 MB), `public/data/raw/*.csv` (publicado no site) e `public/data/*.json` (~4,3 MB com indentação).
- Cada atualização commita ~10 MB de CSV, e o repositório cresce rápido.
- A home baixa o JSON inteiro (Quina ≈ 1,3 MB) para usar uma janela de ~100 concursos.

**Correção.** Minificar os JSONs; gerar um `ultimos-300.json` por modalidade para o gerador; avaliar não versionar o CSV bruto (baixar no CI) ou usar Git LFS; publicar só o necessário em `/data`.

### C7 — `updatedAt` e metadados  `P3`
`updatedAt` é o horário da importação, não o do último concurso. Incluir `ultimoConcurso` e `ultimaData` no JSON e mostrá-los na página `/dados` e na home.

### C8 — Finais de linha  `P2`
Os arquivos têm CRLF. Adicionar `.gitattributes` (`* text=auto eol=lf`) para evitar diffs ruidosos e problemas em scripts de shell.

---

## D. Build, PWA, SEO e infraestrutura

### D1 — Service Worker não instala  `P1`
**Problema.** `sw.js` faz `cache.addAll([... '/Projeto-Loteria/favicon.svg'])`, mas **`favicon.svg` não existe** em `public/` nem em `dist/` (o `Base.astro` também o referencia, então o favicon dá 404). `addAll` rejeita se qualquer item falha, então o SW não completa a instalação. Além disso:
- O caminho de registro está fixo em `Base.astro` (`'/Projeto-Loteria/sw.js'`) e o SW compara `startsWith('/assets/')` / `'/data/'`, que **nunca casam** porque o caminho real começa com `/Projeto-Loteria/`. Na prática só valem os fallbacks por extensão.
- Ícones/`.svg`/`.png` sem hash em estratégia cache-first ficam desatualizados.
- `skipWaiting` + `clients.claim` com nome de cache fixo (`v1`) pode misturar versões.

**Correção.** Criar o `favicon.svg`; pré-cachear com `Promise.allSettled`; derivar o prefixo de `import.meta.env.BASE_URL` (injetar no registro); versionar o cache pelo hash do build (ou usar `@vite-pwa/astro`); remover comentários e código de recursos que não existem. Conferir também se `site.webmanifest` tem ícones PNG 192/512 (e "maskable") para garantir instalabilidade.

### D2 — `/api/*` não funciona em build estático  `P0`
**Problema.** `astro.config.mjs` usa `output: 'static'`. As rotas `src/pages/api/probabilidade.ts` e `validacao.ts` leem `url.searchParams`, mas em build estático são executadas **uma vez**, sem parâmetros, e o resultado é gravado em arquivo: `dist/api/validacao` contém apenas `{"erro":"Parâmetro \"modalidade\" obrigatório…"}`. `src/pages/api/backtest.ts` nem aparece no `dist/`. A página `/validacao` faz `fetch('/api/validacao?modalidade=…')` e, no GitHub Pages, recebe sempre esse JSON de erro. A página está quebrada em produção. (Confirmado pelo conteúdo do `dist/`, não testei o site ao vivo.)

**Correção.** Escolher uma:
- Calcular no navegador (importar as funções de `domain/` no script da página, num worker se for pesado). Remove a necessidade de "API".
- Pré-renderizar um JSON por modalidade com `getStaticPaths` (`/api/validacao/mega-sena.json` …) e fazer a página buscar o arquivo certo.

Remover os headers `Access-Control-Allow-*` de `/api/*` do `_headers` (não fazem sentido para arquivos estáticos) e atualizar o ADR `0002-sem-backend.md`.

### D3 — `_headers` é ignorado no GitHub Pages  `P1`
**Problema.** O arquivo `public/_headers` é um recurso do Netlify/Cloudflare Pages; o GitHub Pages não aplica. Ou seja, CSP, `X-Frame-Options`, HSTS, `Referrer-Policy`, `Permissions-Policy`, COOP/COEP e as regras de cache **não existem** em produção. Além disso o arquivo está mal formado (blocos `/assets/*` e `/data/*` indentados *dentro* de `/*`) e `Cross-Origin-Embedder-Policy: require-corp` quebraria o carregamento do Google Fonts se algum dia fosse aplicado.

**Correção.**
- Se continuar no GitHub Pages: adicionar `<meta http-equiv="Content-Security-Policy" content="…">` no `Base.astro` (sem `frame-ancestors`, que só funciona por header), e documentar que os demais headers não estão disponíveis.
- Se quiser os headers de verdade: migrar para Cloudflare Pages ou Netlify.
- Em qualquer caso, corrigir a sintaxe do `_headers` e remover o COEP. Registrar a decisão em um ADR.
- Reduzir `'unsafe-inline'` usando hashes (há o script `build:sri` no `package.json`, que pode ser a base).

### D4 — `sitemap.xml` e `robots.txt` apontam para `example.com`  `P0`
**Problema.** `public/sitemap.xml` está escrito à mão com `https://example.com/…`; `robots.txt` aponta para `https://example.com/sitemap-index.xml` e ainda tem o comentário "IMPORTANTE: Substitua…". `@astrojs/sitemap` está nas dependências, mas **não está registrado** em `astro.config.mjs`. Os buscadores não conseguem usar nenhum dos dois. O sitemap manual também omite `/simulador` e `/validacao`.

**Correção.**
```js
// astro.config.mjs
import sitemap from '@astrojs/sitemap';
export default defineConfig({
  site: 'https://ivanmamedio.github.io',
  base: '/Projeto-Loteria',
  output: 'static',
  integrations: [sitemap()],
});
```
Apagar `public/sitemap.xml`, e em `robots.txt` usar `Sitemap: https://ivanmamedio.github.io/Projeto-Loteria/sitemap-index.xml` e remover o comentário de template. Atualizar também o `llms.txt`, se tiver URLs.

### D5 — CI não roda `tsc`  `P1`
`ci.yml` executa Biome e Vitest, mas não checa tipos: os 5 erros de F1 passam. Adicionar `npx tsc --noEmit` (ou `astro check`, com `@astrojs/check`) como passo obrigatório.

### D6 — Deploy não depende de testes  `P1`
`deploy.yml` faz build e publica a cada push em `main`, sem rodar testes nem `data:check`. Rodar lint, `tsc`, testes unitários e `data:check` antes do build (ou fazer o deploy só após o sucesso do workflow de CI) e ativar proteção de branch.

### D7 — Node 20  `P2`
Os workflows, `engines` e o README usam Node 20, que saiu de suporte em abril de 2026 (confirme em nodejs.org). Atualizar para Node 22 ou 24 LTS (o ambiente de teste que usei já roda Node 22 sem problemas) e atualizar `.nvmrc`/`engines`/README.

### D8 — Vulnerabilidades (`npm audit`)  `P1`
Resultado: 6 vulnerabilidades (1 crítica, 4 altas, 1 moderada), todas na cadeia do `astro` (esbuild, sharp/libvips, vite, zod). O `package.json` fixa `astro: ^4.0.0`; o caminho de correção é uma atualização maior do Astro.

Como o site é estático, a maior parte das falhas afeta o servidor de desenvolvimento e o build, não os visitantes, então o risco real é menor, mas vale resolver.

**Correção.** Planejar a migração do Astro (ler os guias de migração das versões intermediárias, rodar testes e e2e a cada salto), ativar Dependabot/Renovate e tornar o `npm audit --omit=dev` um passo (não bloqueante no início) do CI.

### D9 — Constantes duplicadas do caminho base  `P3`
`'/Projeto-Loteria'` aparece em `astro.config.mjs`, `Base.astro`, `sw.js`, `playwright.config.ts`, etc. Centralizar (variável de ambiente ou módulo único).

### D10 — `.gitignore`  `P3`
Faltam `.astro/` (tipos gerados) e `.vscode/` está ignorado, mas há `.vscode/settings.json` no zip (se for útil ao time, versionar só ele). `test-results/` e `dist/` já estão ignorados: confirme que não estão commitados.

---

## E. Segurança e privacidade

### E1 — Google Fonts contradiz "zero coleta"  `P1`
`Base.astro` faz `preconnect` para `fonts.googleapis.com` e `fonts.gstatic.com`, e a CSP permite esses domínios. Cada visita envia o IP do visitante ao Google. O site promete "zero coleta de dados pessoais", "sem tracking".

**Correção.** Hospedar as fontes localmente (por exemplo, pacotes `@fontsource`), remover `preconnect` e os domínios da CSP; ou, se mantiver, declarar isso em `/privacidade`.

### E2 — Revisar os `innerHTML` com dados dinâmicos  `P2`
O histórico usa `textContent` (bom). Mas `validacao.astro` (~linha 135, `card.innerHTML = ...`) e `simulador.astro` (~linha 507, `tr.innerHTML = ...`) montam HTML com template string. Se algum valor interpolado vier de fonte externa (resposta de API, JSON, URL), há risco de XSS. Trocar por criação de nós (`textContent`) ou escapar sempre. Revisar também a função "Compartilhar seleção": se ela lê dezenas da URL, validar tipo e faixa antes de usar.

### E3 — `console.log` do worker em produção  `P2`
`generate.worker.ts` loga em cada geração, e o segundo log imprime `opcoes` **depois** de `opcoes.concursos = concursos`, ou seja, milhares de linhas de histórico no console. Remover ou proteger com `import.meta.env.DEV`.

### E4 — Política de privacidade e termos  `P2`
Atualizar `/privacidade` e `/termos` para refletir: localStorage (histórico e aceite do aviso de jogo responsável), cache do Service Worker, fontes (E1) e a doação voluntária por PIX (a chave é dado pessoal do mantenedor; avaliar impacto de exibi-la).

---

## F. Qualidade de código e testes

### F1 — Cinco erros de tipo (`tsc --noEmit`)  `P1`
| Arquivo | Erro | Correção |
|---|---|---|
| `src/domain/patterns.ts:495` | `number \| undefined` passado onde se espera `number` | Guarda (`if (x === undefined) continue;`) ou valor padrão |
| `src/domain/sampling.ts:52-53` | A troca por desestruturação `[indices[i], indices[j]] = [indices[j], indices[i]]` gera `undefined` com `noUncheckedIndexedAccess` | `const tmp = indices[i]!; indices[i] = indices[j]!; indices[j] = tmp;` (os índices estão garantidamente no intervalo) |
| `src/domain/validation.ts:457` | `mediaAcertosTeorica` não existe no tipo `{ valor; mediaAcertos; taxaAceitacao; jogosGerados }` | Adicionar a propriedade ao tipo (se for usada) ou remover |

### F2 — Duplicação e fontes de verdade múltiplas  `P2`
- `RULES` ("spec-aligned") e `MODALIDADES` em `rules.ts` descrevem as mesmas regras; manter só uma e derivar a outra.
- `overlap()` existe em `diversification.ts` e `diversify.ts`.
- Lógica de pesos em dois lugares (`domain/weights.ts` e `generate-modules/weights.ts`); `frequenciaPonderada`/`atrasoPonderado` parecem sem uso e a documentação de `atrasoPonderado` ("maior atraso, menor peso") **contradiz** o E2 (`atrasoWeights` dá mais peso a quem está mais atrasado).
- Tipo do retorno de `generateGames` declarado duas vezes (assinatura e variável `result`): extrair `GenerateResult`.

### F3 — Código morto  `P2`
`gerarLote` em `diversify.ts` só é usada pelo próprio teste e tem parâmetros ignorados (`_dezenasFrequencia`, `_dezenasAtraso`); `sampleWeightedSort`; possíveis outros exports não usados. Rodar `knip` ou `ts-prune` e remover.

### F4 — API do gerador  `P2`
`generateGames(request, quantidade?, rngOrSeed, _fallbackDepth, onProgress)` tem 5 parâmetros posicionais, `quantidade` aparece também em `request`, e `_fallbackDepth` é detalhe interno exposto. Passar para `generateGames(request, { rng, onProgress })` com `GenerateOptions` tipado (em vez do `Record<string, unknown>`), e mover a recursão do fallback para função interna.

### F5 — Testes que faltam  `P2`
- Tamanho padrão do jogo por modalidade (A1).
- Faixa de dezenas válidas, incluindo rejeição de 100 na Lotomania (A2).
- O fallback é sinalizado em `meta` (A3), e cenários normais afirmam `fallback.aplicado === false`.
- Aceitação do E3 dentro de faixa documentada (A4).
- Uniformidade do E0: qui-quadrado sobre a frequência de cada dezena em, por exemplo, 50.000 jogos.
- Direção do viés do E1/E2: dezenas mais frequentes/atrasadas devem ser mais sorteadas.
- `ultimosN` pega os concursos mais recentes (guarda a ordem dos dados).
- E4 reduz a sobreposição média em relação a sorteio aleatório.
- Pesos inválidos (`NaN`, 0, negativos) em `sampleWeighted` (A8).
- Definir limites mínimos de cobertura em `vitest.config.ts` (o CI usa `--coverage`, mas não há `coverage` configurado).

### F6 — Arquivos grandes  `P3`
`validation.ts` (772 linhas), `patterns.ts` (615) e `generate-modules/index.ts` (442) deveriam ser divididos por responsabilidade.

### F7 — `validation.test.ts` na raiz  `P3`
Está fora de `src/`; mover para junto de `src/domain/validation.ts`.

---

## G. Limpeza do repositório

| Item | Ação |
|---|---|
| `apply_all_css.ps1`, `apply_forms.ps1`, `apply_hero.ps1`, `apply_patches.ps1`, `replace_cards.ps1` | Remover (scripts de patch pontuais) |
| `cards_new.css`, `forms_new.css`, `hero_new.css` | Remover ou integrar em `src/styles` |
| `final-actionlint-target.log` | Remover |
| `src/styles/global.css.restored` | Remover |
| `AGR_DESIGN_METHODOLOGY.md`, `Prompt_Mestre_Site_Loteria.md`, `tasks_loteria.md`, `teorias_analise_padroes.md`, `correcoes.md`, `AUDIT_REPORT.md`, `SECURITY_AUDIT.md`, `UI_UX_AUDIT_REPORT.md`, `UPGRADE_EVALUATION.md` | Mover para `docs/` (ou arquivar/remover); deixar a raiz com README, LICENSE, CHANGELOG, configs |
| `checklist_para_lan_amento_de_site.md` | Renomear (o nome perdeu o "ç" e o "ç"/"ã"): `checklist-lancamento.md` |
| `docs/superpowers/plans|specs/*` | Notas de trabalho de agente: arquivar ou remover; manter só ADRs e documentação de usuário |
| Comentários "Referência: tasks_loteria.md — F10" no código | Apontar para a metodologia publicada |

---

## H. Documentação e legal

### H1 — Licença  `P0`
`package.json` tem `"license": "UNLICENSED"` e não há `LICENSE`; o site afirma "código aberto" e "qualquer um pode verificar". Sem licença, o código é legalmente "todos os direitos reservados". Escolher uma (MIT ou Apache-2.0 para permissivo; GPL/AGPL para copyleft), adicionar o arquivo `LICENSE`, atualizar `package.json` e o rodapé. Se houver dados de terceiros (LotoAgora/CAIXA), documentar a licença/termos de uso deles separadamente.

### H2 — README  `P2`
Hoje é mínimo. Incluir: o que é o projeto, como rodar, estrutura de pastas, como atualizar os dados, como funcionam E0–E4 (com link para a metodologia), como contribuir, licença, link do site.

### H3 — Versão do algoritmo e changelog  `P2`
`ALGORITHM_VERSION = '0.1.0'`: as correções de A1–A6 mudam o comportamento, então devem subir a versão e ganhar uma entrada de changelog (`version.ts` já tem estrutura `ChangelogEntry`). Criar também `CHANGELOG.md`.

### H4 — Metodologia sincronizada com o código  `P2`
Documentar: os parâmetros e presets de β, a composição real de pesos de E1/E2 (A6), a calibração do E3 (A4), a lógica de fallback (A3), a diferença entre sobreposição e distância de Hamming (A11), a faixa de dezenas por modalidade.

### H5 — Arquivos de comunidade  `P3`
O site convida a abrir issues/discussions: adicionar `CONTRIBUTING.md`, templates de issue/PR e `SECURITY.md` (política de reporte de vulnerabilidades).

### H6 — ADRs  `P3`
Atualizar `0002-sem-backend.md` conforme D2 e criar ADRs para a decisão de hospedagem/headers (D3) e para a fonte de dados (B1).

---

## I. Interface e acessibilidade (não testei a UI no navegador)

- Mostrar sempre as estratégias **efetivamente aplicadas** e avisos de fallback (A3).
- Esconder/desabilitar controles sem efeito (A10).
- Incluir as páginas existentes no menu (B8).
- Rodar Lighthouse e axe (já há `@axe-core/playwright`) nas páginas `/simulador`, `/validacao` e `/probabilidade`, e não só na home.
- Verificar o fluxo mobile da Lotomania (grade de 100 dezenas).

---

## J. Cálculos e estatística (revisão aprofundada)

**Resumo do que foi conferido e está correto** (para você não mexer à toa):
- `combCached`, `combBigInt`, `hipergeometricaPmfExact` e `oneIn`: comparados com `scipy.stats.hypergeom` em todas as faixas de acerto das 4 modalidades, com erro relativo ≤ 4×10⁻¹⁶. As probabilidades "1 em X" do jackpot batem com as oficiais: Mega-Sena 50.063.860, Lotofácil 3.268.760, Quina 24.040.016. Na Lotomania o resultado é 11.372.636 porque `oneIn` arredonda ao inteiro mais próximo (o valor exato é 11.372.635,885…); a Caixa costuma divulgar o valor truncado, então defina e documente a convenção.
- Média e variância teóricas da soma, variância dos acertos, `isFibonacci` (0–3000 conferido contra a sequência), `fibonacci`/`fibonacciFromOne`.
- Fisher-Yates e amostragem ponderada Efraimidis-Spirakis (já citados antes), Holm-Bonferroni (`holmBonferroni`) e `normalCdf` (Abramowitz-Stegun, erro ≤ 1,5×10⁻⁷).
- Simulated annealing do E4: lógica correta (troca, Metropolis, resfriamento, atualização do conjunto de disponíveis).
- A integridade dos dados históricos está boa: sem lacunas de numeração, sem concursos duplicados, e todos os sorteios têm a quantidade certa de dezenas, sem repetição e dentro da faixa.

### J1 — p-valor do qui-quadrado (`stats.ts`) está errado  `P0`
**Problema.** `pValorChiQuadradoExato` devolve praticamente só 0 ou 1. Comparação com `scipy.stats.chi2.sf`:

| χ² | gl | correto (scipy) | `stats.ts` |
|---|---|---|---|
| 3,84 | 1 | 0,05004 | 0,00000 |
| 24 | 24 | 0,46160 | 0,00000 |
| 59 | 59 | 0,47551 | 0,00000 |
| 80 | 59 | 0,03578 | 1,00000 |
| 120 | 99 | 0,07424 | 1,00000 |

Como a página `estatisticas/[modalidade].astro` imprime `p-valor = {chi.pValor.toFixed(4)}`, **o site hoje publica p = 1,0000 (Mega-Sena), 0,0000 (Lotofácil), 1,0000 (Quina) e 0,0000 (Lotomania)**. Os valores corretos do χ² de Pearson sobre os mesmos dados seriam 0,0234 / 0,4828 / 0,0911 / 0,8828 (e ver J2: nem esses são a referência certa).

Causa provável: a série de `lowerGamma` começa com `term = 1` e multiplica por `x/(s+k)` já na primeira volta, o que introduz um fator `x` a mais em relação à série padrão (que começa em `1/s`); a continuação fracionária também não bate com os valores de referência. Os testes existentes só verificam `0 <= p <= 1`, por isso não pegaram.

**Correção.** Substituir por uma implementação padrão da gama incompleta regularizada superior Q(a, x) (Numerical Recipes `gser`/`gcf`), já validada aqui contra o `scipy` com erro absoluto máximo de 10⁻¹⁴ numa grade de 15 casos:
```ts
function gammaQ(a: number, x: number): number {
  if (x <= 0) return 1;
  if (x < a + 1) {                       // série
    let ap = a, del = 1 / a, sum = del;
    for (let n = 0; n < 1000; n++) {
      ap++; del *= x / ap; sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-15) break;
    }
    return 1 - sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
  }
  const FP = 1e-300;                     // fração contínua (Lentz)
  let b = x + 1 - a, c = 1 / FP, d = 1 / b, h = d;
  for (let i = 1; i < 1000; i++) {
    const an = -i * (i - a);
    b += 2; d = an * d + b; if (Math.abs(d) < FP) d = FP;
    c = b + an / c;         if (Math.abs(c) < FP) c = FP;
    d = 1 / d; const del = d * c; h *= del;
    if (Math.abs(del - 1) < 1e-15) break;
  }
  return Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
}
export const pValorChiQuadrado = (chi2: number, gl: number) =>
  chi2 <= 0 ? 1 : gammaQ(gl / 2, chi2 / 2);
```
(`logGamma` já existe no arquivo.) Alternativa: usar uma biblioteca estatística testada em vez de manter a matemática própria.

**Validar.** Fixture de testes com valores do `scipy` (tabela acima, mais `(10, 5) → 0,07524`, `(35, 24) → 0,06840`, `(99, 99) → 0,48110`, `(300, 99) ≈ 0`) com tolerância 10⁻⁹.

### J2 — Teste de uniformidade sem correção de população finita  `P0`
**Problema.** Cada concurso sorteia `k` dezenas **sem reposição** de `N`. Isso faz a contagem de cada dezena ter variância `E·(1 − k/N)` (e não `E`), então a estatística de Pearson tem média ≈ `N − k`, e não `N − 1` graus de liberdade. Verificado por Monte Carlo sob H0:

| Modalidade | χ² observado | média do χ² sob H0 (simulada) | N − k | p empírico (MC) | p com correção `χ²/(1 − k/N)` |
|---|---|---|---|---|---|
| Mega-Sena (3.084 concursos) | 82,50 | 53,75 | 54 | **0,0060** | 0,0041 |
| Lotofácil (3.827) | 23,63 | 9,95 | 10 | **0,0007** | 0,0001 |
| Quina (7.165) | 96,22 | 75,43 | 75 | **0,0467** | 0,0382 |
| Lotomania (2.998) | 82,60 | 80,23 | 80 | 0,3927 | 0,3652 |

O comentário do código (`// sem fator de correção arbitrário`) indica que um fator de correção foi retirado por parecer arbitrário; o fator correto para este caso é justamente `1 − k/N`. Sem ele, o teste é conservador (a Lotofácil quase nunca "rejeitaria" a uniformidade, pois o χ² esperado é 10 contra 24 gl).

**Correção.** Usar `chi2Ajustado = chi2 / (1 - k / N)` com `N − 1` graus de liberdade, ou calcular o p-valor por Monte Carlo sob H0 (como o projeto já faz em `validation.ts`). Passar `k` (e o offset da modalidade, ver J10) para `quiQuadrado`.

**Cuidado ao publicar o resultado.** Com o teste corrigido, Mega-Sena (p≈0,006) e Lotofácil (p≈0,0007) mostram desvio estatisticamente detectável da uniformidade. Aplicando Holm entre as 4 modalidades, ambos continuam significativos a 5%. O tamanho do efeito, porém, é pequeno na prática:

| Modalidade | maior desvio de frequência vs. esperado | desvio típico sob H0 | maior \|z\| |
|---|---|---|---|
| Mega-Sena | +17,1% / −18,9% | ±5,4% | 3,51 |
| Lotofácil | +3,9% / −4,6% | ±1,3% | 3,50 |
| Quina | +13,9% / −11,1% | ±4,6% | 3,04 |
| Lotomania | +9,6% / −10,1% | ±3,7% | 2,77 |

Eu não afirmaria nada a partir disso além de "o histórico não é perfeitamente uniforme, e o efeito é pequeno e não indica poder preditivo". Vale investigar antes de publicar: dividir o histórico por período (mudanças de máquina/bolas), comparar a primeira e a segunda metade dos concursos, e reportar o tamanho do efeito junto com o p-valor, com o aviso de comparações múltiplas. Atenção a como isso conversa com o texto do site ("todos os números têm a mesma chance"): a frase continua correta como propriedade teórica de um sorteio honesto, mas a seção de estatísticas deve explicar o que o teste mede.

### J3 — Outras duas implementações do p-valor são inválidas  `P0`
`backtest.ts` (`pValorQuiQuadrado`) e `pages/simulador.astro` (idem, com outro `erf`) tentam a aproximação de Wilson-Hilferty, mas a fórmula está errada (não padroniza o escore z) e o `erf` está mal aplicado. O resultado quase não depende do χ²:

| χ² | gl | correto | `backtest.ts` | `simulador.astro` |
|---|---|---|---|---|
| 3,84 | 1 | 0,0500 | 0,148 | 0,115 |
| 24 | 24 | 0,4616 | 0,161 | 0,121 |
| 80 | 59 | 0,0358 | 0,158 | 0,120 |
| 120 | 99 | 0,0742 | 0,158 | 0,120 |

A tabela do simulador mostra, portanto, p-valores sem informação. Além disso, essas duas rotinas usam `esp = Math.max(esperado, 0.5)`, que distorce o χ² quando o esperado é muito pequeno (ver J8).

**Correção.** Apagar as duas cópias e importar a função única de J1 (para o simulador, que roda no navegador, importar de `src/domain/stats`). Existem, no total, **quatro** implementações de p-valor/erf no projeto (`stats.ts`, `backtest.ts`, `simulador.astro`, `validation.ts` com `normalCdf`): manter só uma.

### J4 — Probabilidade exibida por jogo está errada  `P0`
**Problema.** `describe.ts` calcula `1 em C(universo, k)` com `k = jogo.dezenas.length`. Isso só é a chance do prêmio máximo quando a aposta tem exatamente as dezenas sorteadas (6, 15, 5). Fora disso:

| Caso | exibido hoje | correto |
|---|---|---|
| Mega-Sena, 7 dezenas | 1 em 386.206.920 | 1 em 7.151.980 |
| Lotofácil, 16 dezenas | 1 em 2.042.975 | 1 em 204.298 |
| Lotomania, 20 dezenas (consequência do bug A1) | 1 em 5,36×10²⁰ | n/a |
| Lotomania, aposta correta de 50 (20 acertos) | n/a | 1 em 11.372.636 |

**Correção.** Usar `oneIn(universo, tamanhoAposta, dezenasSorteadas, dezenasSorteadas)` (já existe e foi validada) e mostrar, quando fizer sentido, as faixas de prêmio (via `distribuicaoAcertos`). Chamar `descreverJogo` sempre com o `tamanhoAposta` efetivo.

**Validar.** Testes com as probabilidades oficiais publicadas (Mega 50.063.860; 7 dezenas 7.151.980; Lotofácil 3.268.760 / 16 dezenas 204.298; Quina 24.040.016; Lotomania 11.372.636, documentando a convenção de arredondamento).

### J5 — A "validação honesta" tem alta taxa de falso positivo  `P1`
**Problema.** O objetivo de `gerarRelatorioValidacao` é dizer se o histórico "tem estrutura explorável ou é compatível com ruído". Testei em dados 100% aleatórios (30 históricos simulados de 600 concursos por modalidade; 60 réplicas Monte Carlo para calibrar, para manter o teste rápido):

| Modalidade | "aleatório" | "anomalias leves" | **"anomalias fortes"** |
|---|---|---|---|
| Mega-Sena | 16 | 3 | **11 (37%)** |
| Lotofácil | 21 | 0 | **9 (30%)** |

A causa é a regra `memoriaForte > 0 → 'anomalias-fortes'`: ela exige ≥3 de 10 lags significativos a 5% **em uma dezena** e testa 30 dezenas sem correção de múltiplas comparações (a chance por dezena sob H0 é ≈1,2%, e com 30 dezenas a chance de pelo menos uma passa de 25%). O veredito da página `/validacao` seria "anomalias fortes" um terço das vezes em dados que sabemos serem aleatórios, o que contradiz o lema "detecta ilusões, não padrões".

**Correção.**
- Trocar a regra de memória por Ljung-Box (ou limiar calibrado por Monte Carlo) por dezena e aplicar Holm entre as dezenas, como já é feito para o runs test e o KS.
- Testar **todas** as dezenas, não só as 30 primeiras (`dezenas.slice(0, 30)` deixa de fora a metade alta do universo na Mega-Sena e boa parte do universo na Quina e na Lotomania).
- No KS: `ksTest` só compara com `(i+1)/n`, ignorando a comparação com `i/n` (a estatística D fica subestimada), a série de atrasos é discreta, o p-valor analítico `2·exp(−2nD²)` não é válido nesse caso, e o `criticalValue` 1,48/√n corresponde a ≈2,5% (não 5%). A decisão final usa o p-valor analítico em vez dos limiares Monte Carlo que o próprio código calibra: usar sempre uma só fonte.
- "Calibração": `predicoes` é a constante `k/N` para todas as dezenas, então o ECE é ≈0 por construção (a verificação não pode falhar). Compare previsões fora da amostra por dezena ou remova o teste.
- `sensitivityAnalysis`: `mediaAcertosTeorica = k²/N` só vale para aposta de tamanho `k` (na Lotomania o esperado é 50·20/100 = 10, não 4); além disso o teste compara os jogos sempre com os primeiros `nTestes` concursos do histórico, ou seja, com os mais antigos, o que não tem relação com o parâmetro variado. Também causa o erro de tipo em `validation.ts:457` (F1).

**Validar.** Teste automatizado: rodar o relatório em ≥200 históricos simulados e exigir taxa de "anomalias fortes" ≤ ~5% (rode com os padrões `mcReplicas = 2000` para confirmar; os números acima usaram 60 réplicas).

**Desempenho.** `calibrarLimiaresMC` gera `replicas × nConcursos` sorteios com `[...universoArr]` + `splice` (O(N) por sorteio), algo na casa de 10⁸–10⁹ operações com os padrões na Lotomania. Se a validação passar a rodar no navegador (D2), usar Web Worker, menos réplicas por padrão e `sampleNoReplace`.

### J6 — Janela adaptativa, calibração e BMA usam verossimilhança inválida  `P1`
**Problema.** Em `adaptive-window.ts`, `calibration.ts` e `patterns.ts` (`aprenderPesosBMA`):
- Como "negativos" entram **só as primeiras `k` (ou 10) dezenas não sorteadas em ordem numérica**, ou seja, sempre as de número mais baixo, e não todas nem uma amostra aleatória. Isso não é uma verossimilhança.
- A suavização `(freq + 1) / (T + universo)` não corresponde a nenhum modelo: para janelas curtas subestima a probabilidade (T=10 na Mega dá 0,029 em vez de ≈0,1), o que favorece artificialmente janelas grandes.
- Resultado medido: `encontrarJanelaOtima` devolve **500 (o máximo permitido) nas 4 modalidades com os dados reais e também com dados aleatórios** (em 11 de 12 execuções com dados sintéticos; uma devolveu 450). Ou seja, a rotina não seleciona nada: apenas escolhe o maior candidato. Isso é esperado num processo honesto (a melhor janela é "todos os dados", pois não há deriva), mas então "janela ótima" é uma afirmação sem conteúdo.
- O BMA (`aprenderPesosBMA`) é um softmax da média das verossimilhanças com diferenças da ordem de 10⁻², o que dá pesos ≈ 1/8 para todos os fatores.

**Correção.** Escolher uma:
1. Remover a janela adaptativa, a calibração e o BMA do caminho do usuário (e do `meta`), deixando a janela como escolha explícita; ou
2. Refazer com Bernoulli log-loss sobre **todas** as `N` dezenas, suavização Beta `(freq + α)/(T + 2α)` e teste em muitos concursos (não 20), reportando a incerteza e comparando com o baseline uniforme. Documentar que, em sorteio honesto, o resultado esperado é "nenhuma janela supera o uniforme".

### J7 — `patternFilter` e fatores de padrão  `P1`
**Problema.**
- A parte "tipicidade via Lempel-Ziv" binariza a **lista ordenada** de dezenas pela mediana. Uma lista ordenada vira sempre `000…111`, então a complexidade é constante para todos os jogos e todos os concursos e o filtro nunca rejeita (e `sdh = 0` cai no fallback `0.05`).
- A mesma parte recalcula `lempelZivComplexity` para **todo o histórico da janela a cada candidato** (O(candidatos × janela)); é um gargalo de desempenho que não produz nada.
- `sd > mediaGap × 3` é matematicamente impossível para `k ≤ 11` (o máximo de desvio/média dos intervalos é √(k−2) < 3) e, nas modalidades com `k` maior, os intervalos mínimos de 1 fazem com que praticamente nunca ocorra. Condição morta.
- Os fatores de `patternWeights` não têm fundamento estatístico e se contradizem: `fibonacciPesos` reduz o peso das dezenas Fibonacci quando elas saíram **acima** do esperado e aumenta quando saíram abaixo (falácia do apostador, aplicada por construção); `energiaPesos` dá peso ∝ `exp(−atraso/T)` (penaliza o atraso) enquanto o E2 premia o atraso; `interferenciaPesos(slide, energia)` conta duas vezes fatores já incluídos; "quantum walk" é uma caminhada em ciclo sobre os índices (a dezena 60 é "vizinha" da 1) com efeito de ~1–5% no peso; `markovPesos` condiciona na quantidade de pares do último sorteio. São no total 8 fatores combinados por média geométrica.

**Correção.** Remover `patternFilter` (ou reduzi-lo às checagens que de fato filtram, calculando qualquer estatística do histórico uma vez por geração). Tirar `patternWeights` do caminho de E1/E2 (ver A6) e, se quiser manter, rotular como "experimental/educativo", desligado por padrão, e sem nomes que sugiram base científica ("quântico", "Hamiltoniano"). Documentar a diferença entre uma ponderação descritiva (frequência/atraso) e uma previsão.

### J8 — Backtest: poder estatístico e contagem  `P1`
- `nTestes = 50` por padrão não tem poder nenhum: na Mega-Sena o número esperado de acertos é 0,6 e as categorias de 4+ acertos têm esperado ≈ 0,04 por 50 tentativas. Para detectar um viés é preciso milhares de jogos; como é barato gerar, use `nTestes ≥ 2000`.
- As categorias com esperado < 0,5 são "piso" em 0,5 (`Math.max(esperado, 0.5)`), o que infla o χ² artificialmente. O correto é agrupar as caudas até esperado ≥ 5 ou usar um teste sobre a **média de acertos** (z-test com média e variância hipergeométricas conhecidas).
- Se `N − janela < nTestes`, o laço roda menos vezes, mas `mediaAcertosObservada` divide por `nTestes` e os esperados usam `nTestes`: contagem incorreta.
- `catch { acertosObs[0]++ }` registra falha de geração como "0 acertos", escondendo erros e viesando o resultado: contar falhas à parte.
- `tamanhoAposta: k` usa 20 na Lotomania (a aposta real é 50), e `mediaAcertosEsperada = k²/universo` também assume aposta = `k` (ver J5).
- O backtest tem a mesma implementação de p-valor inválida de J3.

### J9 — `guards.ts` não é usado  `P1`
`validarParametrosGeracao`, `validarHistorico` e `validarJogoGerado` não são chamadas por nenhum código de produção (só por testes); `parse-request.ts` repete uma validação própria e **divergente** (é de lá que vem o erro da dezena 100, A2). Além disso `validarJogoGerado` tem a condição `length !== dezenasSorteadas && length < minDezenas`, que aceita um jogo de 20 dezenas na Lotomania (`length === dezenasSorteadas`), o que mascara exatamente o bug A1.

**Correção.** Corrigir a condição para `length < minDezenas || length > maxDezenas`; usar `guards` em `parseRequest` e como asserção final em `generateGames` (cada jogo: tamanho certo, dezenas únicas, ordenadas e dentro de `[min, max]`); `validarHistorico` ao carregar os JSONs.

### J10 — Outros pontos nos cálculos  `P2`
- `quiQuadrado` descobre se a modalidade é base 0 olhando o menor valor observado; com janela curta na Lotomania (por exemplo, 10 concursos, ≈10% de chance de a dezena 0 não aparecer) o mapeamento desloca tudo. Receber o offset da modalidade.
- A heurística `universo === 100` aparece em `stats.ts`, `patterns.ts`, `validation.ts`, `calibration.ts`, `adaptive-window.ts` e `filters.ts` para detectar a Lotomania. Trocar por `modalidade.id` ou por `minUniverso`/`maxUniverso` de `rules.ts`.
- Combinatória duplicada: `combCached`, `combBigInt`, `calcularCombinacoes` (em `describe.ts`), `combinacoes`/`combinacoesBigInt` (em `stats.ts`) e duas versões da hipergeométrica (`number` e exata). Consolidar em `combCached`.
- `atrasoAcumulado` varre o histórico inteiro, de frente para trás, a cada dezena (O(N·k) por dezena); calcular todos os atrasos numa única passagem reversa. `patternWeights` chama `pmiMatriz` duas vezes (coocorrência e energia) a cada geração: calcular uma vez e fazer cache por (modalidade, janela).
- `bootstrapCI` sorteia um índice por réplica que nunca é usado; `createRng` em `validation.ts` duplica `mulberry32` de `rng.ts`.
- `fractionToDecimal` devolve `'1'`/`'0'` nos casos limite em vez do formato de 50 casas usado no resto.
- `opt(opcoes, 'concursos', 'historico', 'dados', 'data', ...)` aceita chaves genéricas como `data`/`jogos` (risco de colisão); aceitar só uma chave.

### J11 — Testes de cálculo que faltam  `P1`
- Fixture de p-valores do χ² com valores do `scipy` (J1) e teste de que o p-valor sob H0 é aproximadamente uniforme (Kolmogorov-Smirnov sobre p-valores de 500 históricos simulados).
- Média do χ² sob H0 ≈ `N − k` (J2).
- Taxa de falso positivo do relatório de validação ≤ ~5% em ≥200 históricos simulados (J5).
- Probabilidades por faixa de prêmio das 4 modalidades contra valores de referência (J4), incluindo apostas maiores que o mínimo.
- `patternFilter` realmente rejeita algum caso e não recalcula o histórico por candidato (J7).
- Cada jogo gerado passa em `validarJogoGerado` (J9).
- Teste de uniformidade do E0 e de direção do viés em E1/E2 (F5).

---

## K. O que ficou sem revisão (faça ou me envie para revisar)

1. `etl/import.ts` e `etl/check.ts` (ver C5) e `scripts/generate-sri.js`.
2. As páginas `index.astro`, `simulador.astro` (a lógica de simulação no cliente, além do p-valor de J3), `validacao.astro`, `probabilidade.astro`, `sobre.astro` e `estatisticas/`: texto, links e scripts.
3. Os testes e2e (não executei Playwright). Rodar: `npx playwright install chromium && npm run build && npm run test:e2e`.
4. O site publicado ao vivo: Lighthouse, console do navegador, Service Worker no DevTools e links quebrados.
5. `src/domain/fibonacci.ts` foi validado numericamente (sequência e `isFibonacci`), mas as funções `analyzeFibonacciDistribution`/`fibonacciGaps` não foram lidas.

---

## Ordem de execução sugerida

**Etapa 1 — Correções que mudam o resultado ou o que o usuário vê (P0)**
A1, A2, A3 (com mensagem na UI), **J1–J4 (cálculos estatísticos e probabilidade exibida)**, B1 (texto ou fonte), B8 (página de metodologia e links), D2 (`/validacao`), D4 (sitemap e robots), H1 (licença).

**Etapa 2 — Pipeline de dados (P0/P1)**
C1, C2, C3, C5, depois testar o workflow com `workflow_dispatch`.

**Etapa 3 — Confiabilidade e segurança (P1)**
D1, D3, D5, D6, D8, E1, F1, A4, A5, A6, B2, J5–J9.

**Etapa 4 — Qualidade (P2)**
J10, J11, F2–F5, A7–A10, B3–B5, C4, C6, C8, D7, E2–E4, H2–H4 (e subir `ALGORITHM_VERSION`).

**Etapa 5 — Polimento (P3)**
G, A11, A13, C7, D9, D10, F6, F7, H5, H6, I.

---

## Definição de "100% redondo"

O projeto pode ser considerado pronto quando todos estes comandos passam sem erro:

```bash
npm ci
npm run check                 # Biome
npx tsc --noEmit              # tipos (0 erros)
npm run test:unit -- --coverage
npm run build
npm run data:check
npx playwright install --with-deps chromium && npm run test:e2e
npm audit --omit=dev          # sem vulnerabilidades altas/críticas
npx lychee --base dist dist   # sem links quebrados (ou ferramenta equivalente)
```

E estas verificações de cálculo (seção J) também passam:
- [ ] p-valor do χ² confere com o `scipy` (fixture) e a página de estatísticas usa a versão corrigida (com `1 − k/N`).
- [ ] Taxa de "anomalias fortes" do relatório de validação ≤ ~5% em dados simulados aleatórios.
- [ ] Probabilidade exibida por jogo igual à hipergeométrica exata para qualquer tamanho de aposta.
- [ ] Nenhuma rotina de cálculo duplicada (p-valor, `erf`, combinatória, `mulberry32`).

E estas verificações manuais também estão ok:
- [ ] Lotomania gera 50 dezenas por jogo, nunca inclui 100, e o Combinado informa claramente quando um filtro foi relaxado.
- [ ] Texto da fonte dos dados reflete a realidade (B1).
- [ ] `/metodologia`, `/validacao`, `/simulador` e `/probabilidade` funcionam e estão no menu.
- [ ] `sitemap-index.xml` gerado com o domínio correto e referenciado no `robots.txt`.
- [ ] `update-data.yml` executado manualmente com sucesso e o site republicado em seguida.
- [ ] Service Worker instalado (DevTools → Application) e sem 404 de favicon.
- [ ] `LICENSE` presente e coerente com o texto do site.
- [ ] Nenhuma requisição a domínios de terceiros (aba Network), ou a política de privacidade declara cada uma.
