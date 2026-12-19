# Revisão V2 — Jogo na Hora (Projeto-Loteria)

Revisão feita em 17/12/2026 sobre o `Projeto-Loteria-V2.zip` e sobre o site publicado (https://ivanmamedio.github.io/Projeto-Loteria/). O foco desta rodada foi o problema que você relatou: **os botões de gerar jogos não funcionam**.

**Resumo.** Os botões não funcionam por **três bugs encadeados** no gerador da home, e os três já existiam na versão anterior. Todos foram reproduzidos e corrigidos num ambiente de teste; as correções estão no arquivo `correcoes-gerador.patch` e explicadas abaixo. Fora do gerador, o V2 resolveu quase tudo o que a revisão anterior apontou. O que sobra de relevante: o site ainda mostra dados de 13/11, e eu cometi um erro de diagnóstico sobre o Service Worker (item V4).

## Como foi verificado

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit` | **0 erros** |
| `npx biome check .` | sem problemas |
| `npx vitest run` | **163 de 163** passam |
| `npm run build` | 16 páginas |
| Verificador de links no `dist/` | **451 links internos, 0 quebrados** |
| Workflows (YAML) | os 3 válidos |
| `npm audit --omit=dev` | 0 vulnerabilidades (completo: 9, ver V9) |
| Leitura da home publicada | links de navegação corretos no site ao vivo |
| **Simulação do navegador (jsdom)** | cliquei nos botões da página gerada, antes e depois das correções |

Limitação: não tenho navegador aqui (o download do Chromium é bloqueado), então usei o jsdom para executar o código da página e clicar nos botões. Isso valida a lógica e o fluxo da interface, mas não substitui um teste manual no navegador (ver a lista no final). Também não consigo executar JavaScript ao abrir o site publicado; por isso reproduzi o problema localmente a partir do mesmo código.

---

## 1. Por que os botões não funcionam

### V1 — O script do gerador nunca chega ao navegador  `P0`
**Problema.** Em `src/pages/index.astro` (última linha), o script da página está assim:
```astro
<script type="module" src="../ui/index-script.ts"></script>
```
Quando o Astro encontra um `<script>` com atributos além de `src` (aqui, `type="module"`), ele não processa nem empacota o arquivo. No `dist/index.html` o resultado é literalmente:
```html
<script type="module" src="../ui/index-script.ts">
```
O navegador pede `/ui/index-script.ts`, que não existe (404), e mesmo que existisse não executaria TypeScript. Resultado: **nenhum `addEventListener` do `index-script.ts` é registrado**. Ficam sem função o botão "Gerar", o "Gerar meu primeiro jogo", a grade de dezenas, o histórico, "Copiar", "Compartilhar" e o PIX. Também deixam de ser preenchidos os contadores da home ("Atualizado em —").

A versão original usava `<script>` simples (que o Astro empacota). A troca para `type="module" src="…ts"` aconteceu nas correções anteriores, e a versão que enviei antes já tinha o mesmo problema.

**Por que os testes não pegaram.** O teste e2e "home page loads and button works" só verifica que o botão está visível e **não está desabilitado depois do clique**, o que também é verdade quando o botão não faz nada.

**Correção (testada).**
```astro
<script>
  import '../ui/index-script';
</script>
```
Depois dessa mudança, o `dist/index.html` passa a ter `<script type="module" src="/Projeto-Loteria/assets/index.astro_astro_type_script_index_0_lang.<hash>.js">`, e o arquivo é gerado e contém a lógica.

### V2 — A "seleção automática" gera sempre o mesmo jogo (01-02-03-…)  `P0`
**Problema.** Com o script funcionando, o primeiro clique no botão da home deu **`01 - 02 - 03 - 04 - …`**. Em `src/ui/index-script.ts`, `executarSorteio` faz:
```ts
if (autoSelecionar.checked && dezenasMarcadas.length < minDezenas) {
  const todas = dezenasDoUniverso(mod);
  // ...
  for (let i = 0; i < todas.length && adicionadas < faltam; i++) {
    const d = todas[i]!;                 // <- sempre as primeiras, em ordem
    ...
```
O comentário diz "completa com dezenas **aleatórias**", mas o laço pega as primeiras `faltam` dezenas livres em ordem crescente. Sem nenhuma marcação, o "universo" passado ao gerador vira exatamente `01…06` (Mega-Sena), então **só existe um jogo possível**. Com mais de um jogo no lote, o gerador não consegue produzir jogos distintos e cai em fallback (`[generate] Fallback final: gerando sem filtros (E0)…`).

Agravantes no mesmo trecho:
- `minDezenas = regras.dezenasSorteadas` usa o tamanho do **sorteio** (Lotomania: 20) e não o da **aposta** (`regras.minDezenas`, Lotomania: 50), contradizendo o resto do projeto.
- Há um erro "Você selecionou N dezenas, mas o mínimo é X" quando se marca **mais** que o mínimo, o que proíbe justamente a seleção de um conjunto maior de onde sortear.
- A versão original sorteava dezenas extras com RNG; a atual regrediu para "as primeiras".

**Correção (testada).** O conjunto de candidatas passa a ser: as dezenas marcadas, se houver pelo menos o mínimo; senão, com a seleção automática ligada, o **universo inteiro**; senão, a mensagem de erro. Trocar o bloco de `const dezenasMarcadas = …` até antes de `const originalBtn = …` por:
```ts
  // Pool de candidatas: as dezenas marcadas (se houver o mínimo) ou o universo inteiro.
  const marcadas = Array.from(selecionadas).sort((a, b) => a - b);
  let dezenasMarcadas: number[];
  if (marcadas.length >= minDezenas) {
    dezenasMarcadas = marcadas;
  } else if (autoSelecionar.checked) {
    dezenasMarcadas = dezenasDoUniverso(mod as ModalidadeId);
  } else {
    // ... mantém o alerta existente: "Selecione pelo menos ${minDezenas} dezenas ou marque 'Seleção automática' ..."
    return;
  }
```
e `minDezenas = regras.minDezenas;`.

**Resultado dos testes depois da correção (jsdom, 5 jogos cada, estratégia E0):**

| Modalidade | Dezenas por jogo | Jogos distintos | Exemplo |
|---|---|---|---|
| Mega-Sena | 6 | 5 de 5 | 14 26 27 28 42 55 |
| Lotofácil | 15 | 5 de 5 | 01 04 05 06 08 09 11 13 14 16 17 19 22 23 25 |
| Quina | 5 | 5 de 5 | 29 37 63 71 78 |
| Lotomania | 50 | 5 de 5 | (50 dezenas entre 01 e 99) |

Também conferi: o botão "Gerar meu primeiro jogo" dá jogos diferentes a cada clique; marcar 8 dezenas na Mega faz todos os jogos saírem **dentro dessas 8**; "Marcar todos", "Limpar seleção" e "Limpar histórico" funcionam; o histórico recebe os jogos gerados.

### V3 — O "Combinado" roda como E0  `P0`
**Problema.** O select da home tem o valor `combinado`, e a UI o envia direto ao gerador (`estrategia: estrategia.value`). O gerador só reconhece `E0…E4`, e a versão original traduzia `combinado → ['E1','E3','E4']` antes de chamar. Hoje o resultado é `estrategiasAtivas: ["E0 (uniforme)"]` com taxa de aceitação 100%: quem escolhe "Combinado" recebe jogos uniformes, sem filtros nem diversificação.

**Correção (testada).** Em `executarSorteio`, no payload:
```ts
estrategia: estrategia.value === 'combinado' ? ['E1', 'E3', 'E4'] : estrategia.value,
```
**Medição depois da correção** (histórico real, E1+E3+E4, seed fixa): nas 4 modalidades, com lotes de 3 e 10 jogos e janelas de 100 e 500 concursos, **0 fallbacks** e `estrategiasAtivas` com as três estratégias; tempo de **4 a 83 ms** por lote (a geração roda na thread principal, e é rápida o bastante para isso).

### Como aplicar as correções de V1 a V3 (e V4, V8)
O arquivo **`correcoes-gerador.patch`** reúne as mudanças em 3 arquivos (`src/pages/index.astro`, `src/ui/index-script.ts`, `src/layouts/Base.astro`). Na raiz do repositório:
```bash
patch -p1 < correcoes-gerador.patch
```
(Testei em modo `--dry-run` sobre uma extração limpa do V2 e aplica sem conflito. Como os arquivos usam finais de linha CRLF, prefira `patch -p1` a `git apply`.) Se preferir, aplique à mão os trechos mostrados neste documento.

Depois: `npm run build`, confira que `dist/index.html` **não** contém `src="…​.ts"` e teste no navegador.

---

## 2. Outros problemas novos

### V4 — O Service Worker não é registrado em nenhuma página  `P1`  *(erro meu na revisão anterior)*
Na revisão anterior eu escrevi que o `@vite-pwa/astro` injeta o `registerSW.js` automaticamente e recomendei apagar o bloco manual de registro. **Isso estava errado:** o texto que eu encontrei no `dist/index.html` era do próprio bloco manual. Depois de removê-lo, o build gera `dist/registerSW.js`, mas **nenhuma página o referencia**, então o PWA nunca é ativado.

**Correção (testada; já está no patch).** Em `Base.astro`, logo depois do `<link rel="manifest">`:
```astro
<script is:inline src={`${base}registerSW.js`}></script>
```
Depois do rebuild, todas as páginas, exceto `offline.html` (que não precisa), carregam o script. Confira em DevTools → Application → Service Workers que há **um** SW ativo (`/Projeto-Loteria/sw.js`).

### V5 — O site ainda mostra os dados de 13/11  `P0`
Os JSONs do V2 terminam nos mesmos concursos da versão anterior (Mega-Sena 3084 em 10/11; Lotofácil 3827, Quina 7165 e Lotomania 2998 em 11/11), e o site publicado mostra **17.074 concursos analisados**, a mesma soma. Com o script corrigido, o campo "Atualizado em" passa a ser preenchido (no teste local: 13/11/2026). Em 13/12 a Mega-Sena já estava no concurso 3098.

Os workflows do V2 estão corretos: YAML válido, na pasta certa, cron diário (01h e 06h UTC), disparo do deploy e alerta de defasagem. Ainda assim, o que está publicado não foi atualizado. Para fechar:
1. Faça push das correções deste documento (isso também publica o site com os botões funcionando).
2. GitHub → **Actions → "Atualizar Dados das Loterias" → Run workflow** com `force = true`.
3. Abra o "Resumo" da execução: a Mega-Sena deve passar do 3084. Se parar em 3084, o problema é a fonte (LotoAgora).
4. Se o passo "Commit, push e disparo do deploy" falhar, confira em **Settings → Actions → General → Workflow permissions** (leitura e escrita) e se há **proteção de branch** em `main` bloqueando o push do bot.
5. Confirme que **Settings → Pages → Source** está em "GitHub Actions".

### V6 — Versões de Node diferentes  `P2`
`update-data.yml` e `deploy.yml` usam `node-version: '24'`, enquanto `.nvmrc` e `engines` dizem 22. Escolha uma versão (24 ou 22) e use a mesma nos workflows, no `.nvmrc`, no `engines` e no README.

### V7 — Os testes e2e não detectam um site quebrado  `P1`
O teste e2e do gerador só confere que o botão não fica desabilitado. Troque por asserções reais e adicione uma trava no CI:
```ts
test('gerar jogos funciona', async ({ page }) => {
  await page.goto('/Projeto-Loteria/');
  await aceitarResponsabilidade(page);
  await page.getByRole('button', { name: /Gerar 3 jogos/i }).click();
  const cards = page.locator('#resultado-avancado .game-card');
  await expect(cards).toHaveCount(3);
  const textos = await cards.locator('.game-card__dezenas').allTextContents();
  expect(new Set(textos).size).toBe(3);            // jogos distintos
  for (const t of textos) expect(t.split('-').length).toBe(6); // Mega-Sena
});
```
Acrescente variações para Lotomania (50 dezenas), Combinado (sem aviso de fallback) e seleção manual (todos os jogos dentro do conjunto marcado).

Trava barata no CI, depois do `npm run build`, que teria pego o V1:
```bash
! grep -rE 'src="[^"]+\.tsx?"' dist   # nenhuma página pode apontar para .ts
```
Vale também extrair a regra do conjunto de candidatas para uma função pura (`resolverPool(marcadas, minDezenas, auto, universo)`) em `src/ui/` e testá-la com Vitest: nada marcado → universo; 3 marcadas com auto → universo; 8 marcadas → as 8; 3 marcadas sem auto → erro; Lotomania exige 50.

### V8 — Textos e links da home  `P2`  *(já no patch)*
- O card da Lotomania mostra "**20 dezenas** · R$ 3,00", mas a aposta é de 50 dezenas (o 20 é o tamanho do sorteio). O card usava `mod.dezenasSorteadas`; o patch usa `mod.minDezenas` (6 / 15 / 5 / 50).
- O card do E3 aponta para `como-funciona#e3`, âncora que não existe; os outros apontam para `metodologia#eX`. O patch troca para `metodologia#e3`.
- Na linha de metadados do resultado, mostre também as estratégias efetivamente aplicadas (`meta.estrategiasAtivas`), não só "Janela" e "Taxa de aceitação". Assim, se um dia o Combinado voltar a cair em fallback, o usuário vê.
- A função `generateWithWorker` não usa worker (o comentário diz que "pode ser adicionado depois"). Como a geração leva menos de 100 ms, renomeie para `generate` e apague o comentário para não confundir.

### V9 — Pendências menores  `P3`
- `rolldown` continua como dependência direta (já vem do `@vite-pwa/astro`): remover.
- Intervalos ainda soltos: `@biomejs/biome ^1.0.0`, `@playwright/test ^1.0.0`, `typescript ^5.0.0`.
- `npm audit` completo: 9 vulnerabilidades (1 crítica, no `astro`, cuja correção só existe numa versão maior). Em produção são 0.
- Em `deploy.yml` e `ci.yml`, `data:check || echo …` nunca falha. Se o objetivo é aceitar só a defasagem, faça o `check.ts` distinguir "erro estrutural" (falha) de "dados antigos" (aviso), em vez de ignorar tudo.
- CSP: `img-src` ainda permite `https:` (confira se algo externo é necessário).
- Limpeza: `.superpowers/` e `REVISAO_POS_CORRECOES.md` na raiz (mover para `docs/`).
- Não reverifiquei nesta rodada: J6 (janela adaptativa), F2/F3 (código duplicado e morto), A7 e A11–A13.

---

## 3. Placar da revisão anterior

| Item | Status | Observação |
|---|---|---|
| N1 Links quebrados (`base` sem barra) | ✅ | 451 links, 0 quebrados; o site ao vivo já tem os links certos |
| N2 Workflows inválidos / no lugar errado | ✅ | Em `.github/workflows/`, YAML válido, cron diário, deploy disparado |
| N3 Registro duplicado do SW | 🟡 | Bloco manual, `public/sw.js` e `site.webmanifest` removidos, mas o registro ficou faltando (V4) |
| N4 E3 impossível na Lotomania | ✅ | Aceitação 60,5% (Mega 45,6%, Lotofácil 66,0%, Quina 62,0%) |
| N5 `tsc` falhando | ✅ | 0 erros |
| N6 Dependências (`lychee`, sitemap) | ✅ | Removidos; resta `rolldown` (V9) |
| N7 SW pré-cacheava os dados | ✅ | `globIgnores: data/**` + `NetworkFirst` |
| N8 CSP / `_headers` | ✅ | Sem `unsafe-eval`; `_headers` removido |
| N9 Rotas `/api` mortas | ✅ | Removidas |
| N10 Regra de dias / defasagem no ETL | ✅ | Defasagem passou a ser erro no `check.ts` |
| N11 `wait-for-ci` frágil | ✅ | `deploy.yml` roda lint e testes por conta própria |
| N12 Cobertura, licença, calendário | ✅ | Cobertura configurada; LICENSE com seu nome e 2026; checkbox de calendário desabilitado onde não se aplica |
| Limpeza do repositório | ✅ | Logs, `.ps1`, `validation.test.ts` da raiz e relatórios antigos arrumados |

---

## 4. Ordem de execução

1. Aplicar `correcoes-gerador.patch` (V1, V2, V3, V4, V8) e rodar `npm run build`.
2. Conferir no navegador (lista abaixo) e fazer o push.
3. Rodar o workflow "Atualizar Dados das Loterias" com `force = true` (V5).
4. Adicionar o e2e real e a trava do CI (V7).
5. V6 e V9 quando houver tempo.

## 5. Verificação no navegador depois do deploy

Rode o `npm run build && npm run preview`, abra o site e confira:
- [ ] DevTools → Network: `index.astro_astro_type_script_index_0_lang.<hash>.js` carrega com **200** (e nenhuma requisição a `.ts`).
- [ ] "Gerar meu primeiro jogo" mostra 6 dezenas diferentes a cada clique na Mega-Sena.
- [ ] Em "Gerador avançado": 5 jogos na Lotomania têm 50 dezenas cada e são distintos.
- [ ] Estratégia "Combinado": a linha de metadados não mostra aviso de fallback.
- [ ] Marcar 8 dezenas na Mega-Sena e gerar: todos os jogos usam só essas 8.
- [ ] "Copiar" copia o jogo, o histórico guarda e "Limpar histórico" limpa.
- [ ] "Atualizado em" mostra a data do último sorteio (depois do passo 3, a data de hoje ou do último sorteio).
- [ ] DevTools → Application → Service Workers: um SW ativo; o manifest carrega sem 404.
- [ ] Console sem erros em vermelho.

```bash
npm run check && npx tsc --noEmit && npm run test:unit -- --coverage && npm run build
! grep -rE 'src="[^"]+\.tsx?"' dist
```
