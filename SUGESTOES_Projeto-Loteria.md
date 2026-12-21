# Análise do Projeto Loteria ("Jogo na Hora")

Revisão do código do `Projeto-Loteria.zip` + página publicada (ivanmamedio.github.io/Projeto-Loteria), com foco no motor que gera jogos a partir do histórico.

**Como eu analisei:** li o código de `src/domain/**`, rodei o gerador com os dados reais do `public/data/*.json` (400 lotes de 10 jogos por cenário), comparei E0 × E1 × E2, e conferi os dados contra os resultados oficiais mais recentes. Não consegui rodar a suíte `vitest` aqui (o `node_modules` veio do Windows e falta o binário do rollup para Linux), então os testes unitários **não foram executados** por mim. Tudo que aparece como "medido" abaixo veio de scripts que rodei por fora.

---

## TL;DR

| # | Gravidade | Achado |
|---|---|---|
| 1 | 🔴 Crítico | **O histórico nunca chega no cálculo.** E1, E2, janela, gaps do E3, calibração e backtest rodam todos como se não houvesse histórico. Regressão do último commit. Correção de 1 linha. |
| 2 | 🟠 Alto | Depois de corrigir, E1/E2 ficam **agressivos demais**: amplificam ruído (E2 β=2 chega a 7× numa dezena e 0× em outra). |
| 3 | 🟠 Alto | **Dados desatualizados**: Mega-Sena parou no 3091 (26/11); o último real é o 3099 (15/12). Quina está ~1 mês atrás. O `updatedAt` esconde isso. |
| 4 | 🟠 Alto | O **backtest atual não testa nada** (mesmo bug do #1), então a "validação científica" do site está vazia. |
| 5 | 🟡 Médio | A calibração e o checkbox "Padrões avançados" prometem mais do que o código faz. |
| 6 | 🟡 Médio | Seed mostrada como `-1` na UI (não dá pra reproduzir um lote). |
| 7 | 🟢 Baixo | Higiene do repo: `node_modules` versionado (5.863 arquivos), arquivos de debug na raiz, caminho local vazado. |

---

## 1. 🔴 O histórico é ignorado (regressão do commit `a317d96`)

### O que acontece

Em `src/domain/generate-modules/index.ts`, o commit "fix: corrigir erros de TypeScript no CI" trocou:

```ts
const concursos = historicoParaMotor ?? extractConcursos(opcoesOriginais);
```

por:

```ts
// Garantir que concursos nunca seja undefined para o tipo de executarGeracao
let concursosParaMotor: number[][] | undefined;   // <- nunca recebe valor
...
const concursos = concursosParaMotor;              // <- sempre undefined
```

Resultado: `windowed` é sempre `[]`. Com isso:

- `frequencyWeights` e `atrasoWeights` recebem tudo zero → todos os pesos viram `1` → **E1 = E2 = E0**.
- `createFilterChecker` não recebe `gapsHistorico`.
- `calibracao` nunca roda (`windowed.length > 0` é falso).
- `meta.historicoDisponivel` sai `false` mesmo com 3.091 concursos carregados.
- O slider "Janela de concursos" na UI não faz nada.

### Como eu confirmei

Mesma seed, Mega-Sena, 3.091 concursos reais, 300 lotes × 10 jogos:

```
E1 β=2 COM histórico:  top 15:340 53:326 51:325 | bot 20:269 14:272 33:276
E0 (uniforme):         top 15:340 53:326 51:325 | bot 20:269 14:272 33:276   <- idêntico
```

Depois da correção abaixo, o mesmo teste dá `top 58:820 27:614 17:582 | bot 46:47 26:60 34:63` e `historicoDisponivel: true`.

### Correção

```diff
-  // Garantir que concursos nunca seja undefined para o tipo de executarGeracao
-  let concursosParaMotor: number[][] | undefined;
-
   let rng: IRandom;
 ...
-  const concursos = concursosParaMotor;
+  const concursos = historicoParaMotor ?? extractConcursos(opcoesOriginais);
```

Se o TypeScript reclamou de "hoisting", o problema era só a ordem de declaração. Basta manter `historicoParaMotor` declarado antes do uso, que já está.

### Por que o CI não pegou

Nenhum teste em `generate.test.ts` passa `historico` para `generateGames` (grep vazio). Testes de tipo passam; comportamento não era verificado. Adicione estes testes (vão falhar no código atual e passar com a correção):

```ts
it('E1 com histórico produz resultado diferente de E0 (mesma seed)', () => {
  const marcadas = Array.from({ length: 60 }, (_, i) => i + 1);
  const base = { modalidade: 'mega-sena' as const, dezenasMarcadas: marcadas };
  const e0 = generateGames({ ...base, opcoes: { estrategia: 'e0' } }, 10, 123);
  const e1 = generateGames({ ...base, opcoes: { estrategia: 'e1', beta: 2 }, historico: HIST }, 10, 123);
  expect(e1.meta.historicoDisponivel).toBe(true);
  expect(e1.games.map(g => g.dezenas)).not.toEqual(e0.games.map(g => g.dezenas));
});

it('opcoes.concursos (backtest/worker) também alimenta o motor', () => {
  const r = generateGames({ modalidade: 'mega-sena', dezenasMarcadas: TODAS,
    opcoes: { estrategia: 'e1', concursos: HIST } }, 3, 1);
  expect(r.meta.historicoDisponivel).toBe(true);
});
```

### Aproveite e limpe o fluxo do histórico

Hoje o histórico entra por **três caminhos** diferentes: `request.historico` (UI), `opcoes.concursos` (worker e backtest) e overrides `opcoes.frequencias/atrasos/pesos`. Escolha um só (`request.historico`), faça o worker e o backtest usarem esse, e remova `extractConcursos` e os overrides. Menos superfície = menos bug desse tipo.

---

## 2. 🟠 Depois de corrigir: E1/E2 amplificam ruído

Medido com os dados reais, 400 lotes de 10 jogos, janela 100. A coluna mostra quantas vezes a dezena **mais** e a **menos** escolhida aparece, em relação ao esperado se fosse uniforme (1,00×):

| Modalidade | Estratégia | Dezena mais escolhida | Dezena menos escolhida |
|---|---|---|---|
| Mega-Sena | E0 | 1,12× | 0,90× |
| Mega-Sena | E1 β=0,5 | 1,34× | 0,65× |
| Mega-Sena | E1 β=1 | 1,75× | 0,43× |
| Mega-Sena | E1 β=2 ("forte") | 2,71× | 0,16× |
| Mega-Sena | E2 β=1 | 3,64× | 0,07× |
| Mega-Sena | E2 β=2 ("forte") | **6,99×** | **0,00×** |
| Quina | E1 β=2 | 3,19× | 0,10× |
| Quina | E2 β=2 | 5,97× | 0,00× |
| Lotofácil | E1 β=1 | 1,09× | 0,86× |

### Por que isso é um problema

1. **A frequência numa janela de 100 concursos é ruído.** Teste χ² de uniformidade na janela dos últimos 100: Mega p=0,47; Quina p=0,92; Lotofácil p=1,00; Lotomania p=0,93. Ou seja, as diferenças entre "quentes" e "frias" são exatamente o que o acaso produz.
2. A fórmula `((f+1)/(média+1))^β` transforma essa diferença pequena em pesos muito desiguais, e a amostragem Efraimidis–Spirakis com k pequeno **amplifica de novo** (o peso `w` não é a probabilidade de inclusão; a inclusão efetiva é bem mais extrema, como a tabela mostra).
3. Efeito prático: o lote inteiro se concentra em poucas dezenas → jogos parecidos entre si → o E4 precisa trabalhar mais para separá-los, e você perde cobertura sem ganhar nada em probabilidade.

### Sugestões (da mais simples para a mais completa)

**a) Encolhimento (shrinkage) automático.** Antes de virar peso, puxe a frequência observada em direção à esperada, na medida em que o histórico *não* se distingue do acaso:

```ts
// f: frequências na janela; mu = T*k/U; df = U-1
const chi2 = soma_i( (f_i - mu)**2 / mu );
const lambda = Math.max(0, 1 - df / chi2);          // 0 = tudo ruído, 1 = muito sinal
const fAdj = f.map(x => mu + lambda * (x - mu));    // use fAdj em frequencyWeights
```

Com os dados atuais: na janela de 100 da Mega-Sena, χ²=59,2 e df=59 → λ≈0 → o E1 vira praticamente uniforme, **o que é a resposta honesta**. No histórico completo da Mega (χ²=84,3), λ≈0,30. Isso combina com a filosofia do site ("sem promessas falsas") e mostra isso na UI de forma natural.

**b) Teto na razão entre pesos.** Faça `w = clamp(w, 1/R, R)` com R≈2. Impede casos como 7×/0×.

**c) Mostre a probabilidade de inclusão efetiva**, não o β abstrato. Em vez de "intensidade: forte", mostre "dezena mais favorecida: 2,7× o normal; menos favorecida: 0,16×". Dá para calcular com ~2.000 amostras no próprio navegador.

**d) Remova "forte" (β=2) do E2** e deixe β máximo em 1. O E2 é a falácia do jogador por definição; a página já avisa, mas a opção "forte" é a que gera o 7×/0×.

**e) Janela.** Padrão de 100 é pouca amostra. Com o shrinkage (a) a janela passa a se autoajustar; sem ele, considere padrão maior (500+) ou histórico inteiro para E1. (O `adaptive-window.ts` foi desativado com razão — escolher janela por validação cruzada em dados sem sinal só escolhe ruído — pode apagar o arquivo.)

---

## 3. 🟡 O que os dados realmente mostram (para embasar a página de metodologia)

Probabilidade de uma dezena sair no concurso seguinte, agrupada pelo atraso dela (todos os concursos, a partir do 200º). Se E2 funcionasse, as faixas de atraso alto estariam acima da base:

| Modalidade | Base | atraso 0–4 | 5–9 | 10–14 | 15–19 | 20–24 | 25–29 | 30+ |
|---|---|---|---|---|---|---|---|---|
| Mega-Sena | 0,100 | 0,101 | 0,101 | 0,099 | 0,098 | 0,101 | 0,097 | 0,095 |
| Quina | 0,062 | 0,062 | 0,063 | 0,062 | 0,062 | 0,063 | 0,063 | 0,062 |
| Lotomania | 0,200 | 0,199 | 0,202 | 0,199 | 0,204 | 0,189 | 0,225 | 0,169* |

\* faixas com poucas amostras (n=354 e 726), dentro da oscilação esperada.

Uniformidade (χ²) no histórico completo: Mega p=0,017; Quina p=0,093; Lotofácil p=0,49; Lotomania p=0,88. A Mega-Sena é a única com p baixo, mas são 4 testes (correção de Bonferroni → ≈0,07), então **não é evidência conclusiva**. Vale mencionar na página `/validacao` como "olhamos e não achamos nada", com esses números.

Essa tabela é um ótimo conteúdo para o site: é transparente e é exatamente o que ele promete.

---

## 4. 🟠 Dados desatualizados (e disfarçados)

Comparei `public/data/*.json` com os resultados publicados:

| Modalidade | Último concurso no site | Último real (busca) |
|---|---|---|
| Mega-Sena | 3091 — 26/11/2026 | 3099 — 15/12/2026 (8 concursos atrás) |
| Quina | 7172 — 19/11/2026 | ~1 mês de defasagem |
| Lotofácil / Lotomania | 27/11/2026 | ~3 semanas de defasagem |

(Para a Mega, confirmei o 3099 em mais de uma fonte de notícias; para as outras, a conclusão vem apenas do calendário de sorteios — vale conferir direto.)

O problema é que o campo `updatedAt` é o horário da **importação** (20/12), não do último sorteio, então tudo parece em dia. E os commits `fe5e325`, `21c5cee` e `0a9bef4` tornaram o `data:check` "não bloqueante", então dado velho não derruba o CI.

**Sugestões:**
- Mostrar na home `ultimaData` + número do concurso (já existe `ultimoConcurso`) em vez de "Atualizado em —".
- Calcular defasagem esperada (último dia de sorteio ≤ hoje) e **falhar o workflow `update-data`** (ou abrir issue) se passar de ~3 dias.
- Mostrar banner no gerador quando a defasagem for grande ("histórico até 26/11").
- Investigar a fonte: o LotoAgora pode estar atrasado, ou o download pode estar retornando cache. Ter uma segunda fonte (API da CAIXA, se aceitar o IP do GitHub Actions; teste antes) como fallback.

---

## 5. 🟠 O backtest atual não testa a estratégia

`backtest.ts` passa o histórico via `opcoes.concursos`, que o motor ignora (achado #1). Logo, o "walk-forward" estava comparando E0 com E0 e, claro, "nenhuma estratégia bate o baseline". Depois da correção, **rode de novo** e atualize os números publicados em `/validacao`.

Melhorias para o backtest:
- **Comparação pareada contra E0**, com as mesmas seeds por concurso (reduz variância; hoje compara contra a hipergeométrica teórica, o que é válido mas menos sensível).
- Reportar **intervalo de confiança** da diferença de média de acertos, não só p-valor.
- Se testar 5 estratégias × 4 modalidades, **corrigir para múltiplos testes** (Holm ou Bonferroni); senão um "p<0,05" aparece por acaso.
- Com `q=1`, o E4 (diversificar) não faz nada. O backtest liga `diversificar: true` à toa.
- Expectativa honesta: não vai haver diferença significativa. Escreva isso na página como resultado, não como falha.

---

## 6. 🟡 Calibração e rótulos que prometem mais do que o código faz

**Calibração (`calibration.ts`)**
- Nunca executou (por causa do #1).
- Recebe `games` mas **só usa o tamanho**: mede o modelo de frequência nos últimos 20 concursos, não os jogos gerados. O nome induz ao erro.
- `interpretacao` compara duas médias de log-loss sem incerteza. Com 20 concursos de teste, vai dizer "melhor" ou "pior" ao acaso. Ou adicione bootstrap/IC, ou exiba apenas quando significativo, ou remova.

**Checkbox "Padrões avançados (Fibonacci, energia, Markov, etc.)"**
- `patternWeights` só combina `coocorrenciaPesos`, `slidingWindowPesos` e `geometriaPesos`. Fibonacci, energia, Markov, quantum walk e interferência **não são aplicados** (o comentário em `patterns.ts` L506–510 inclusive explica por quê: "sem base", "falácia do apostador", "conta duas vezes").
- Ou seja, o rótulo promete funcionalidades que o código desligou. Renomeie para o que é, ou remova o checkbox.
- ~450 linhas de código morto (`energiaPesos`, `markovPesos`, `quantumWalkPesos`, `interferenciaPesos`, `fibonacci.ts`) + `docs/teorias_analise_padroes.md` (com "Equilíbrio de Nash Quântico", "interferência de probabilidade" etc.) contradizem a marca "sem promessas falsas". Sugiro apagar ou mover para um branch/arquivo.

---

## 7. E3 (filtros) e E4 (diversificação)

### E3
Medi a taxa de aceitação em 100 mil sorteios uniformes e a taxa de **sorteios reais** que passam:

| Modalidade | Aceitação (uniforme) | Sorteios reais que passam |
|---|---|---|
| Mega-Sena | 46,7% | 46,7% |
| Lotofácil | 66,7% | 66,9% |
| Quina | 67,0% | 67,1% |

Ou seja: os quantis calibrados estão **corretos** (os sorteios reais passam na mesma proporção), mas isso também mostra que **53% dos sorteios reais da Mega teriam sido rejeitados** pelo filtro. Boa ideia mostrar isso na UI ("este filtro descarta 53% das combinações, inclusive 53% dos sorteios reais") — é transparência pura e evita a leitura "filtro = mais chance".

Outras observações:
- Três cortes de 80% correlacionados (soma, soma² e pares/ímpares) acumulam para ~47%. `impares` é redundante com `pares` (`impares = k − pares`).
- Com o #1 corrigido, o `patternFilter` de gaps passa a receber `gapsHistorico` de verdade. **Não medi a taxa de aceitação depois disso**; meça antes de publicar (se cair muito, os fallbacks silenciosos vão disparar mais).

### O único item com efeito real: evitar calendário
Todo o resto é descritivo; o ganho real possível em loteria parimutuel é **reduzir a chance de dividir o prêmio**. Sugestões:
- Estender além da regra "≤60% das dezenas em 1–31": evitar sequências (1-2-3-4-5-6), progressões aritméticas e linhas/colunas inteiras do volante.
- **Validar com dados**: o CSV bruto já tem `premios_json` e colunas `rateio_*` (número de ganhadores por faixa). Dá para testar se concursos com muitas dezenas ≤31 tiveram mais ganhadores. Se o efeito aparecer, é a única parte do site com evidência a favor; se não, melhor saber.
- Hoje `evitaCal` vale só para universo > 31 e não-Lotomania; está correto, só documente o motivo.

### E4
- O guloso começa por `candidatos[0]` (arbitrário). Funciona, mas o resultado depende da ordem do pool.
- O Simulated Annealing existe mas **a UI não tem como ligá-lo** (flag `sa`/`useSA` não aparece em `index-script.ts`/`index.astro`): código efetivamente morto.
- Mostre uma métrica simples no resultado: "sobreposição máxima entre jogos: N dezenas". Na Mega com 10 jogos dá até para particionar as 60 dezenas sem repetir nenhuma (10×6=60); um "modo cobertura" seria fácil e fácil de explicar. (Não muda a probabilidade por jogo; só a distribuição do lote.)

---

## 8. 🟡 Seed não reproduzível na UI

`index-script.ts` chama `generateGames(request, quantidade, rng, ...)` passando um **objeto** `mulberry32(seed)`. Em `generateGames`, quando `rngOrSeed` não é número, `seed = -1` e `seedExterno = true`. Pelo código, o `meta.seed` exibido/salvo no histórico seria `-1`, impossibilitando reproduzir o lote. Passe o número (`seed`) em vez do objeto. Vale também guardar a seed no item de histórico local e na "Compartilhar seleção".

(Isso eu li no código; não abri a página no navegador para ver o valor mostrado.)

---

## 9. 🟢 Qualidade de código

- `generate-modules/index.ts` (629 linhas) **calcula as flags E0–E4 duas vezes** (uma em `executarGeracao`, outra para o `meta` final), com ~15 aliases cada (`flag('E1') || flag('e1') || flag('frequentes') || flag('maisFrequentes') || ...`). Extraia `resolverEstrategia(opcoes): {e0,e1,e2,e3,e4}` e use nos dois lugares. É o tipo de duplicação que causa divergência silenciosa.
- `calculateWeights` recebe `_evitaCal` sem usar.
- `generate.worker.ts` aparenta estar sem uso (a UI loga "Using main thread"). Se for, apague; se não for, ele não passa `historico` (usa `opcoes.concursos`).
- Código de fallback: em modo simples, se faltar jogo, ele registra **duas** entradas de fallback na mesma iteração (E3+calendário, depois E3+E4+calendário); a última manda. Funciona, mas confunde quem lê o `meta.fallback`.
- Lembrete: o erro do #1 veio de um commit de "corrigir TypeScript". Quando o compilador reclamar, prefira consertar a causa a trocar a expressão; e rode `npm run test:unit` antes do push (o CI deveria ter rodado, mas não tinha teste cobrindo).

---

## 10. 🟢 Higiene do repositório

- **`node_modules/` está versionado**: 5.863 arquivos rastreados (apesar do `.gitignore`, foi commitado antes). Também `dist/` (19) e `.astro/` (4). Corrija com:
  ```bash
  git rm -r --cached node_modules dist .astro
  git commit -m "chore: parar de versionar node_modules/dist/.astro"
  ```
  O `.git` tem ~59 MB só de pack; isso explica parte.
- Arquivos soltos na raiz: `debug-strategy.mjs`, `debug-test.mjs`, `correcoes-calculos-v3.patch`, `AUDITORIA_...md`, `RELATORIO_...md`, `checklist-lancamento.md`. Mova para `docs/` ou apague.
- `.superpowers/sdd/plano_de_correcoes/progress.md` contém o caminho local `C:\Users\carlo\Documents\...`. Não é grave, mas é bom tirar de repo público.
- Dados em 3 cópias (`data/raw`, `public/data/raw`, `dist/data/raw`), ~38 MB. O Pages serve os CSVs brutos (~10 MB) além dos JSONs; confirme se precisa dos dois.
- `@biomejs/biome ^1.0.0` e `@playwright/test ^1.0.0` são ranges muito largos; fixe versões (o lockfile ajuda, mas o range convida a surpresa).
- Working tree com modificações pendentes em `data/samples/*.csv` e `node_modules/**` (efeito do item acima).

---

## 11. Itens para a home/metodologia (o que você pode estar esquecendo)

1. **Preços "ref. 23/10/2026"** estão fixos no HTML. Se a CAIXA reajustar de novo, o site fica errado sem aviso. Coloque num JSON com data e link da fonte, e confira se estão atuais.
2. A home diz "Atualizado em —" no HTML inicial (preenchido por JS). Sem JS, fica o traço. Renderize `ultimaData` no build (já existe `ultimaDataBuild` no `index.astro`; vale checar por que não preencheu no deploy atual).
3. Selo de **idade/jogo responsável** e links (CVV/Jogadores Anônimos) estão bem. Considere acrescentar o canal oficial de jogo responsável da CAIXA.
4. **Acessibilidade das bolas/resultados**: o repo já usa `@axe-core/playwright`; garanta que o E2E roda no CI contra a página do gerador com resultado renderizado, não só a home.
5. **Teste de regressão do motor** (item 1) e um teste de "sanidade estatística" que gera 10 mil jogos em E0 e checa χ² de uniformidade das dezenas — pega bugs de amostragem no futuro.
6. **Mega da Virada**: o concurso 3100 sai em 01/01/2027 (de manhã, segundo as notícias que vi), e é sorteio especial. Se o site tratar esse concurso no histórico, vale marcar como especial (não acumula, regras diferentes) — dependendo do que o importador faz com ele; não verifiquei.

---

## Ordem sugerida de trabalho

1. Aplicar a correção do #1 + os 2 testes de regressão. *(10 min)*
2. Ajustar o `worker`/`backtest` para usar `request.historico`; consertar a seed. *(30 min)*
3. Resolver defasagem dos dados e fazer o workflow falhar quando ficar velho. *(1–2 h)*
4. Shrinkage + teto de pesos no E1/E2; mostrar inclusão efetiva. *(2–3 h)*
5. Rodar o backtest corrigido e atualizar `/validacao` com a tabela do item 3 deste documento. *(1 h)*
6. Limpar rótulo "Padrões avançados", código morto e docs de "teorias quânticas". *(1 h)*
7. Higiene do repo (`git rm --cached`, arquivos soltos). *(15 min)*

---

*Nota final: nada disso muda o fato central que o próprio site já diz — em sorteio justo toda combinação tem a mesma probabilidade. Os dados confirmam: não há sinal de frequência ou atraso. O melhor caminho para o projeto é justamente transformar essa constatação em conteúdo (tabelas do item 3), e deixar E1/E2 como "recorte descritivo" sem amplificar ruído.*
