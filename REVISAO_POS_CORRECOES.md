# Revisão pós-correções — Jogo na Hora (Projeto-Loteria)

Revisão feita em 17/12/2026 sobre o arquivo `Projeto-Loteria-Corrigido.zip`. Este documento (1) confere item por item o `PLANO_DE_CORRECOES.md` anterior, (2) lista problemas **novos**, inclusive alguns introduzidos pelas próprias correções, e (3) dá a ordem de execução para fechar o projeto.

**Resultado em uma frase:** a lógica de cálculo está muito melhor (p-valores, probabilidades, Lotomania, validação), mas há **4 problemas P0 novos** que quebram o site publicado: navegação inteira com links quebrados, workflow de atualização com YAML inválido (por isso os dados continuam parados), Service Worker em conflito, e o filtro E3 da Lotomania impossível de satisfazer.

## Como foi verificado (executado, não só lido)

| Verificação | Resultado |
|---|---|
| `npx vitest run` | **159 de 159 testes passam** |
| `npx biome check .` | sem problemas |
| `npx tsc --noEmit` | **5 erros** (todos `import.meta.env`, ver N5) |
| `npm run build` | 16 páginas geradas |
| `npm run data:check` | passa (com avisos, ver N10) |
| `npm audit --omit=dev` | **0 vulnerabilidades** |
| `npm audit` (completo) | 12 (1 baixa, 5 moderadas, 3 altas, 3 críticas), ver N6 |
| Verificador de links no `dist/` | **11 links quebrados em todas as 16 páginas** (N1) |
| Parse dos workflows (YAML) | **`.github/workflows/update-data.yml` é inválido** (N2) |
| Testes numéricos (p-valor, probabilidades, falso positivo, aceitação do E3) | ver tabelas abaixo |

**Não executei** os testes e2e (Playwright) nem abri o site em um navegador; o que depende de comportamento no navegador (Service Worker, CSP) está marcado como "conferir no DevTools".

---

## 1. Placar do plano anterior

Legenda: ✅ resolvido e conferido · 🟡 parcial · ❌ não resolvido · ◻ não verificado.

| ID | Status | Observação |
|---|---|---|
| A1 Lotomania com 20 dezenas | ✅ | Todas as modalidades geram o tamanho certo (6/15/5/50), testado |
| A2 Dezena 100 na Lotomania | ✅ | `parseRequest` rejeita ("fora do universo [0, 99]") |
| A3 Fallback silencioso | 🟡 | Existe `meta.fallback` e aviso na UI, mas só fora do "hero", sem o motivo; e na Lotomania o E3 **sempre** cai em fallback (N4) |
| A4 Calibração do E3 | 🟡 | Filtros calibrados por Monte Carlo. Aceitação medida: Mega 45,9%, Lotofácil 66,0%, Quina 62,3%, **Lotomania 0%** (N4) |
| A5 `maxPorFaixa` duplicado | ✅ | Fonte única em `filtrosEquilibrio` |
| A6 Pesos de padrões em E1/E2 | ✅ | `usarPadroes` agora é opt-in (padrão `false`) |
| A8/A9 `sampleWeighted` e código antigo | ✅ | Guard `!(peso > 0)`, erro se faltarem itens, `sampleWeightedSort` removida |
| A10 Calendário sem efeito em Lotofácil/Lotomania | ❌ | O checkbox "Evitar padrão de calendário" continua visível para as 4 modalidades |
| A7, A11–A13 | ◻ | Não reverifiquei |
| B1 "Dados oficiais" vs LotoAgora | ✅ | Texto agora diz "dados derivados via LotoAgora (CAIXA)" |
| B2, B4, B5 | ✅ | Sem "Recomendado/Melhor para", contador calculado no build, sem "PWA planejado" |
| B8 Página `/metodologia` | 🟡 | A página existe, mas os links para ela estão quebrados (N1) |
| C1, C2, C3 Workflow de dados | ❌ | O arquivo válido está na **raiz** do repositório e o de `.github/workflows/` tem YAML inválido (N2) |
| C5 Validação do ETL | 🟡 | `check.ts` verifica contiguidade, duplicatas, faixas e ordem; a regra de dias de sorteio está desatualizada e a "defasagem" é só aviso (N10) |
| C6 Tamanho dos dados | 🟡 | JSONs minificados (0,6 a 1,3 MB cada); `data/raw` (11 MB) segue versionado e publicado em `public/data/raw` |
| C8 Finais de linha | ✅ | `.gitattributes` com `eol=lf` |
| D1 Service Worker / favicon | 🟡 | `favicon.svg` existe e o SW agora vem do `@vite-pwa/astro`, mas ver N1, N3 e N7 |
| D2 `/api` estático | ✅ | `/validacao` agora calcula no navegador (`validation-client.ts`); sobrou rota morta (N9) |
| D3 Headers de segurança | 🟡 | CSP via `<meta>` adicionada; `_headers` (inútil no GitHub Pages) continua; CSP com `unsafe-eval` (N8) |
| D4 Sitemap/robots | ✅ | `sitemap.xml` manual com o domínio certo e as 15 páginas; `robots.txt` ok. `@astrojs/sitemap` está instalado e não é usado (N6) |
| D5 `tsc` no CI | 🟡 | Passo existe, mas o `tsc` falha (N5) |
| D6 Deploy depende dos testes | ✅ | Ver ressalva em N11 |
| D7 Node 22 | ✅ | `.nvmrc`, `engines` e workflows |
| D8 Vulnerabilidades | 🟡 | Produção: 0. Completo: 12 (N6) |
| D10 `.gitignore` | ✅ | `.astro/` ignorado |
| E1 Google Fonts | ✅ | Fontes locais via `@fontsource` |
| E3 `console.log` no worker | ✅ | Só em desenvolvimento |
| E4 Privacidade | ✅ | Menciona localStorage e cache |
| F1 Erros de tipo antigos | ✅ | Corrigidos; os 5 de agora são outros (N5) |
| F2 Duplicação | 🟡 | `overlap()` ainda em 2 arquivos; `RULES` e `MODALIDADES` ainda são duas tabelas |
| F3 Código morto | 🟡 | `gerarLote` (`diversify.ts`) continua sem uso em produção |
| F5 Testes de cálculo | 🟡 | Há fixtures do p-valor; faltam teste de links, teste de aceitação do E3 por modalidade e limites de cobertura |
| G Limpeza do repositório | ❌ | Ver seção 4 |
| H1–H3, H5 Licença, README, changelog | ✅ | MIT, README (157 linhas), `CHANGELOG.md`, `ALGORITHM_VERSION = 0.2.0`, CONTRIBUTING e SECURITY |
| **J1** p-valor do χ² | ✅ | Confere com o `scipy` (3,84/1 → 0,05004; 59/59 → 0,47551; 80/59 → 0,03578; 120/99 → 0,07424) |
| **J2** Correção de população finita | ✅ | χ² ajustado e p calculados: Mega 91,66 / 0,0041; Lotofácil 59,08 / 0,0001; Quina 102,64 / 0,0382; Lotomania 103,24 / 0,3652 |
| **J3** p-valores duplicados | ✅ | `backtest.ts` e `simulador.astro` usam a função única |
| **J4** Probabilidade por jogo | ✅ | Usa `oneIn` com o tamanho da aposta |
| **J5** Falso positivo da validação | ✅ | Em dados aleatórios, "anomalias fortes": **1/30** na Mega e **0/30** na Lotofácil (antes 11/30 e 9/30) |
| **J6** Janela adaptativa/BMA | 🟡 | Fora do caminho padrão, mas `encontrarJanelaOtima` ainda devolve o máximo (500 em Mega/Quina/Lotomania, 300 na Lotofácil); remova ou documente |
| **J7** `patternFilter` | ✅ | Lempel-Ziv removido, gaps pré-calculados |
| **J8** Backtest | ✅ | `nTestes = 2000`, `nExecutados` separado |
| **J9** `guards.ts` | ✅ | Usado em `parseRequest` e na validação final de cada jogo |

---

## 2. Problemas novos (P0 primeiro)

### N1 — Todos os links de navegação estão quebrados  `P0`  *(regressão)*
**Problema.** Em `src/layouts/Base.astro` (linhas 4–5):
```astro
const baseRaw = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
const base = baseRaw || '/';
```
`base` fica `/Projeto-Loteria` (sem barra final), mas os templates fazem `${base}termos`, `${base}favicon.svg`, etc. Resultado no `dist/`: `href="/Projeto-Loteriatermos"`. Medido em **todas as 16 páginas**: Termos, Como funciona, Metodologia, Estatísticas, Dados, Sobre, Privacidade, `llms.txt`, `favicon.svg`, `favicon.ico` e `site.webmanifest` dão 404. Só a home e os links montados por `buildUrl` funcionam.

**Correção (testada: o build seguinte tem 0 links quebrados por este motivo).**
```astro
const baseRaw = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
const base = baseRaw ? `${baseRaw}/` : '/';
```
Atenção a usos que esperam `base` **sem** barra final (ex.: `href={base}` continua certo; verifique concatenações do tipo `${base}/algo`). Há ainda um link quebrado por outro motivo: `src/pages/sobre.astro:184` aponta para `simulador/mega-sena`, que não existe; use `simulador/`.

**Prevenir.** Adicionar ao CI um verificador de links sobre o `dist/` (ver N6: `lycheeverse/lychee-action`) e um teste e2e que clique no menu e no rodapé.

### N2 — Workflow de atualização inválido e arquivos no lugar errado  `P0`
**Problema 1.** `.github/workflows/update-data.yml` **não é um YAML válido**: na linha 143, a mensagem de commit multilinha dentro de `run: |` tem linhas começando na coluna 0 (`- Data da importação: ...`), o que encerra o bloco. O GitHub rejeita o arquivo ("Invalid workflow file") e **nenhuma execução, agendada ou manual, acontece**. Isso explica os dados parados desde 13/11.

**Problema 2.** Os arquivos corrigidos que eu enviei (`update-data.yml` e `deploy.yml`) foram colocados na **raiz** do repositório. O GitHub só lê `.github/workflows/`. Os da raiz estão válidos e idênticos aos meus, mas não fazem nada ali.

**Problema 3.** O cron do arquivo em `.github/` é `'0 1 * * 1-6'`, que não cobre a noite de sábado (sorteio de sábado 20h BRT = domingo 01h UTC) e a Mega-Sena agora também sorteia aos domingos.

**Correção.**
1. Mover `update-data.yml` e `deploy.yml` da raiz para `.github/workflows/`, **substituindo** os que existem lá.
2. Apagar as cópias da raiz.
3. Ajustar o cron para todos os dias (`'0 1 * * *'` e uma segunda tentativa `'0 6 * * *'`), como no arquivo que enviei.
4. Em qualquer edição futura, validar com `actionlint` (o repositório já tem `final-actionlint-target.log`, ou seja, a ferramenta já foi usada uma vez) antes de dar push.

**Dados.** No zip, os JSONs ainda terminam no concurso **3084 (10/11)** e `updatedAt` é 13/11; no site da Caixa já existem os concursos até o 3098 (13/12). Se o workflow tiver rodado no GitHub, o seu clone local não está sincronizado: faça `git pull`. Depois de corrigir o workflow, rode-o manualmente com `force = true` e confira no "Resumo" da execução que a Mega-Sena passou do 3084.

### N3 — Registro duplicado do Service Worker  `P0`
**Problema.** O `@vite-pwa/astro` já injeta `registerSW.js` em todas as páginas (confirmado em `dist/index.html`), que registra corretamente `/Projeto-Loteria/sw.js`. Além disso, `Base.astro` (linhas 58–70) tem um segundo bloco que faz `navigator.serviceWorker.register(new URL('./registerSW.js', window.location.href))`: registra o **arquivo `registerSW.js` como se fosse o Service Worker** e com caminho relativo à página (nas subpáginas dá 404). Na home, as duas chamadas disputam o mesmo escopo e o último registro vence, deixando um "SW" sem `fetch` e sem cache: o PWA/offline não funciona. (Confirme em DevTools → Application → Service Workers.)

**Correção.**
- Apagar o bloco `<script>` de registro manual em `Base.astro`.
- Apagar `public/sw.js` (código antigo, sobrescrito no build) e `public/site.webmanifest` (duplicado do `manifest.webmanifest` gerado; o build já avisa "Duplicate precache manifest entries: manifest.webmanifest").
- Apontar o `<link rel="manifest">` para `${base}manifest.webmanifest`.

### N4 — O E3 da Lotomania é impossível  `P0`  *(regressão)*
**Problema.** Os filtros "calibrados" (`filters-calibrated.ts`) são indexados só por modalidade e foram calibrados para o **tamanho do sorteio** (20 dezenas na Lotomania), mas a aposta tem **50**. `filtrosEquilibrio(100, 50)` devolve `soma 841–1139` (a média de 50 dezenas de 0 a 99 é 2.475) e `maxPorFaixa = 4`, e 50 dezenas em 10 faixas de 10 obrigam pelo menos uma faixa com 5 ou mais. Medido: **0 de 20.000 jogos passam** (e 0 de 5.000 no teste isolado de `verificaFiltros`). Por isso o Combinado (E1+E3+E4) na Lotomania sempre cai em fallback (`fallbackDepth: 2`, só E1).

| Modalidade | Aceitação do E3 (sorteios uniformes, sem histórico) |
|---|---|
| Mega-Sena | 45,9% |
| Lotofácil | 66,0% |
| Quina | 62,3% |
| Lotomania | **0,0%** |

**Correção.**
- Calibrar por `(modalidade, tamanhoAposta)`: chave como `lotomania:50` em `FILTROS_CALIBRADOS`, e rodar `scripts/calibrate-filters.ts` com `k = 50` para a Lotomania.
- Em `obterFiltrosCalibrados(id, k)`, só usar o calibrado se `k` bater; caso contrário usar a aproximação analítica (já considera `k`).
- Teste automatizado: para cada modalidade e tamanho de aposta suportado, aceitação do E3 entre ~30% e ~90% e `maxPorFaixa >= ceil(k / faixas)`.
- Se alguma configuração não tiver solução, falhar com mensagem clara em vez de cair silenciosamente (relacionado a A3).

### N5 — `tsc --noEmit` falha e deixa o CI vermelho  `P1`
**Problema.** O CI agora roda `npx tsc --noEmit` antes do build, mas `src/env.d.ts` só referencia `../.astro/types.d.ts`, que é gerado e ignorado pelo git; num checkout limpo o tipo de `import.meta.env` não existe: 5 erros (`patterns.ts:390`, `api/backtest.ts:29`, `utils/base-url.ts:16-17`, `workers/generate.worker.ts:65`).

**Correção (testada: 0 erros).** Acrescentar ao `src/env.d.ts`:
```ts
/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />
```

### N6 — Dependências erradas ou sobrando  `P1`
- **`lychee` (npm) é outro pacote**, não o verificador de links em Rust. Ele puxa `pg@0.8.3` e `request` e responde pelas vulnerabilidades **críticas** do `npm audit` completo. Remover (`npm uninstall lychee`) e, para checar links, usar a action `lycheeverse/lychee-action` no CI sobre o `dist/`.
- `rolldown` está como dependência direta, mas é puxado pelo `@vite-pwa/astro`: remover da lista.
- `@astrojs/sitemap` instalado e não usado (o sitemap é manual): ou registrar a integração e apagar `public/sitemap.xml` (assim o `lastmod` e as novas páginas entram sozinhos) ou remover o pacote.
- O audit completo ainda lista o `astro@5.18.2`, e a correção só existe na major 7.x. Como o site é estático e `--omit=dev` dá 0, é risco baixo; planeje a migração quando for conveniente.
- Intervalos ainda soltos: `@biomejs/biome ^1.0.0`, `@playwright/test ^1.0.0`, `typescript ^5.0.0`. O lockfile protege, mas vale apertar.

### N7 — O Service Worker pré-cacheia os dados  `P1`
**Problema.** `globPatterns` inclui `json`, e o precache (66 entradas, ≈5 MB) contém os 4 arquivos `data/*.json`. Com precache, quem já visitou continua vendo dados antigos até o novo SW ativar, o contrário do objetivo de ter resultados atualizados. Também permanece um `runtimeCaching` para Google Fonts, que o site não usa mais.

**Correção** (em `astro.config.mjs`):
```js
workbox: {
  globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,webmanifest}'],
  globIgnores: ['data/**'],
  cleanupOutdatedCaches: true,
  runtimeCaching: [
    {
      urlPattern: ({ url }) => url.pathname.includes('/data/') && url.pathname.endsWith('.json'),
      handler: 'NetworkFirst',
      options: {
        cacheName: 'dados-loterias',
        networkTimeoutSeconds: 3,
        expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 },
      },
    },
  ],
},
```
Remover as duas regras de `fonts.googleapis.com` / `fonts.gstatic.com`.

### N8 — CSP e `_headers`  `P2`
- A CSP via `<meta>` permite `'unsafe-eval'` e `https://cdn.jsdelivr.net` e `img-src https:`. Conferir se algo realmente precisa disso (o site não deveria carregar scripts externos) e remover o que não for necessário. `frame-ancestors` em `<meta>` é ignorado pelos navegadores.
- `public/_headers` não tem efeito no GitHub Pages e ainda cita `fonts.googleapis.com` e `Cross-Origin-Embedder-Policy: require-corp`. Remover, ou migrar a hospedagem para um serviço que o aplique (Cloudflare Pages/Netlify).

### N9 — Rotas `/api` mortas  `P2`
`src/pages/api/probabilidade.ts` vira um arquivo estático que só devolve `{"erro":"Parâmetro \"modalidade\" obrigatório"}` e `api/backtest.ts` nem é gerado. Nenhuma página as usa. Apagar `src/pages/api/` (isso também elimina um dos erros de `import.meta.env`).

### N10 — `etl/check.ts`: regra de dias e alerta de defasagem  `P2`
- `diasSorteio` está desatualizado: Mega-Sena `[2, 4, 6]` (ter/qui/sáb), mas nos últimos 40 concursos 11 foram aos domingos, 11 às terças e 10 às quintas. A verificação gera uma enxurrada de avisos (inclusive centenas na Lotomania por feriados e especiais) que escondem os importantes. Remova a regra do dia da semana ou torne a lista configurável e atualizada.
- A defasagem hoje é só aviso ("15 dias de sorteio sem dados", exit 0). Transforme em erro (exit 1) quando passar de N dias, para o CI e o workflow avisarem.

### N11 — `deploy.yml` de `.github/workflows` espera o CI de forma frágil  `P2`
O job `wait-for-ci` procura o **último run concluído** de `ci.yml` em `main` (diferente do atual), que não é necessariamente o do mesmo commit. Prefira o `deploy.yml` que enviei (lint, `tsc`, testes e `data:check` dentro do próprio workflow antes do build) ou use `workflow_run`.

### N12 — Pequenos  `P3`
- **A3 na UI:** o aviso de fallback só aparece fora do hero e mostra só o que foi removido; incluir o motivo e as `estrategiasAtivas` realmente aplicadas.
- **A10:** esconder/desabilitar "Evitar padrão de calendário" na Lotofácil e na Lotomania, onde o filtro não se aplica.
- `LICENSE`: "Copyright (c) 2024 Projeto-Loteria" → seu nome e o ano certo (2026).
- Testes: adicionar limites de cobertura em `vitest.config.ts` (não há `coverage` configurado).

---

## 3. Pendências do plano anterior que continuam abertas

- **J6:** remover ou documentar a janela adaptativa (`encontrarJanelaOtima` sempre acaba no máximo permitido) e o BMA.
- **F2/F3:** consolidar `overlap()` (dois arquivos), unificar `RULES` e `MODALIDADES` em `rules.ts`, remover `gerarLote`.
- **C6:** decidir se `data/raw` (11 MB de CSV) precisa ficar versionado e publicado em `public/data/raw`; avaliar `ultimos-300.json` para o gerador.
- **E2 (`innerHTML`):** os usos são de strings estáticas; `validacao.astro:141` monta um card com template string, vale conferir se algum valor interpolado pode vir de fora dos seus cálculos.
- **A7, A11–A13:** não reverificados.

## 4. Limpeza do repositório

| Item | Ação |
|---|---|
| `deploy.yml` e `update-data.yml` na **raiz** | Mover para `.github/workflows/` (N2) e apagar da raiz |
| `final-actionlint-target.log` | Apagar |
| `validation.test.ts` na raiz | Mover para `src/domain/` |
| `PLANO_DE_CORRECOES.md` na raiz | Mover para `docs/` ou remover do repositório |
| `.superpowers/` | Conferir se é ruído de ferramenta e, se for, ignorar |
| `docs/AUDIT_REPORT.md`, `SECURITY_AUDIT.md`, `UI_UX_AUDIT_REPORT.md`, `UPGRADE_EVALUATION.md`, `Prompt_Mestre_Site_Loteria.md`, `AGR_DESIGN_METHODOLOGY.md`, `tasks_loteria.md` | Arquivar (por exemplo `docs/arquivo/`) ou remover; deixar em `docs/` só o que o usuário final ou o contribuidor precisa |

---

## 5. Ordem de execução sugerida

**Etapa 1 — Destravar o site (30–60 min)**
1. N1 (uma linha em `Base.astro` + link `simulador/mega-sena`).
2. N2 (mover os workflows e validar o YAML) e disparar o `update-data` com `force = true`.
3. N3 (remover o registro manual do SW, `public/sw.js` e `public/site.webmanifest`).
4. N5 (uma linha em `env.d.ts`) para o CI voltar a passar.

**Etapa 2 — Correção de cálculo e dados**
5. N4 (filtros por tamanho de aposta, Lotomania) com o teste de aceitação.
6. N7 (dados fora do precache) e N10 (regra de dias e alerta de defasagem).

**Etapa 3 — Higiene**
7. N6 (remover `lychee`, `rolldown`, sitemap), N8, N9, N11, N12.
8. Seções 3 e 4.

## 6. Definição de "pronto"

```bash
npm ci
npm run check                          # Biome
npx tsc --noEmit                       # 0 erros
npx astro check
npm run test:unit -- --coverage        # 159+ testes
npm run build
npm run data:check
npx playwright install --with-deps chromium && npm run test:e2e
npm audit --omit=dev                   # 0 vulnerabilidades
# verificador de links sobre dist/ (lycheeverse/lychee-action no CI): 0 links quebrados
```

Verificações manuais após o deploy:
- [ ] Menu e rodapé abrem todas as páginas (Termos, Sobre, Metodologia, Dados, etc.).
- [ ] DevTools → Application: um único Service Worker (`sw.js`) ativo e o manifest carregando sem 404.
- [ ] `favicon.svg`/`favicon.ico` carregam.
- [ ] Combinado na Lotomania gera 50 dezenas com E3 e E4 realmente aplicados (sem aviso de fallback).
- [ ] No GitHub → Actions, o "Atualizar Dados das Loterias" aparece, roda e o resumo mostra a Mega-Sena em 3098 ou mais.
- [ ] O rodapé/`/dados` mostram "Atualizado em" de hoje ou do último sorteio.
