# Plano de Correções — SUGESTOES_Projeto-Loteria.md

Baseado na auditoria do documento `SUGESTOES_Projeto-Loteria.md` e na leitura do código-fonte.

## Contexto

O commit mais recente `a317d96` ("fix: corrigir erros de TypeScript no CI") introduziu uma regressão crítica: o histórico nunca chega no motor de cálculo. Todas as estratégias E1/E2 rodam como E0 (uniforme). Este é o achado #1 (critico) e bloqueia praticamente tudo o resto (backtest, calibração, E3 com gaps, slider de janela).

## Fase 1 — Correções críticas e sem ambiguidade (aprovar e executar)

### 1.1 Fix crítico #1: histórico nunca chega no cálculo
**Arquivo:** `src/domain/generate-modules/index.ts` (linhas 371-400)

**Problema:** `let concursosParaMotor: number[][] | undefined;` nunca recebe valor, e `const concursos = concursosParaMotor;` é sempre `undefined`. Resultado: `windowed` sempre `[]`, todos os pesos viram 1, `historicoDisponivel` sempre `false`.

**Correção (diff do relatório):**
```diff
-  // Garantir que concursos nunca seja undefined para o tipo de executarGeracao
-  let concursosParaMotor: number[][] | undefined;
-
   let rng: IRandom;
 ...
-  const concursos = concursosParaMotor;
+  const concursos = historicoParaMotor ?? extractConcursos(opcoesOriginais);
```

### 1.2 Testes de regressão (2 novos testes)
**Arquivo:** `src/domain/generate.test.ts`

Adicionar os dois testes do relatório (falham no código atual, passam após o fix #1):
- `E1 com histórico produz resultado diferente de E0 (mesma seed)`
- `opcoes.concursos (backtest/worker) também alimenta o motor`

### 1.3 Fix: seed não reproduzível na UI
**Arquivo:** `src/ui/index-script.ts` (linha 82-90)

**Problema:** `const rng = mulberry32(seed);` passa um objeto `IRandom` para `generateGames`. Quando `rngOrSeed` não é número, `generateGames` define `seed = -1`, impossibilitando reprodução.

**Correção:** passar o número `seed` diretamente (não o objeto rng):
```ts
const rng = mulberry32(seed);
const request = { modalidade, dezenasMarcadas, opcoes, historico };
...
const generatedGames = generateGames(request, quantidade, seed, onProgress);
```

### 1.4 Fix: worker não passa histórico
**Arquivo:** `src/workers/generate.worker.ts` (linhas 88-95)

**Problema:** o worker coloca o histórico em `opcoes.concursos` (linha 89), que o motor ignora (mesmo bug do #1).

**Correção:** passar `historico` no `GameRequest` em vez de `opcoes.concursos`:
```ts
const resultado = generateGames(
  { modalidade, dezenasMarcadas, opcoes, historico: concursos },
  quantidade,
  seed,
  ...
);
```

### 1.5 Fix: backtest não testa estratégia
**Arquivo:** `src/domain/backtest.ts` (linha 97)

**Problema:** `backtestWalkForward` passa `concursos: histAte` dentro de `opcoes`, que o motor ignora.

**Correção:** mover `concursos` para o nível raiz do request (via `parseRequest` aceita `historico`):
```ts
const request = parseRequest({
  modalidade: modalidadeId,
  dezenasMarcadas: dezenasValidas,
  tamanhoAposta,
  historico: histAte,        // <- estava em opcoes.concursos
  opcoes: {
    estrategia,
    janela,
    filtros: true,
    diversificar: true,
    evitaCalendario: false,
  },
});
```

### 1.6 Remover β=2 ("forte") do E2
**Arquivo:** `src/domain/generate-modules/options.ts` (linha 49)

**Problema:** `forte: 2` e `strong: 2` permitem β=2, que chega a 7×/0× de amplificação de ruído.

**Correção:** remover `forte: 2` e `strong: 2` do mapa, deixando β máximo em 1 (médio).

---

## Fase 2 — Redução de ruído E1/E2 (decisão de design necessária)

### 2.1 Shrinkage automático (χ²)
**Arquivo:** `src/domain/generate-modules/weights.ts`

Aplicar encolhimento da frequência observada em direção à esperada quando o histórico não se distingue do acaso (fórmula do relatório). Deixar E1 praticamente uniforme quando não há sinal.

### 2.2 Teto na razão de pesos
**Arquivo:** `src/domain/generate-modules/weights.ts`

`w = clamp(w, 1/R, R)` com R≈2 para impedir casos extremos como 7×/0×.

### 2.3 Apagar `adaptive-window.ts`
Já desativado (J6). Pode ser removido.

---

## Fase 3 — Limpeza de rótulos e código morto

### 3.1 Checkbox "Padrões avançados"
O rótulo promete Fibonacci, energia, Markov, quantum walk, interferência — que não são aplicados (somente coocorrência, sliding-window, geometria). Renomear para o que é, ou remover.

### 3.2 Código morto
`energiaPesos`, `markovPesos`, `quantumWalkPesos`, `interferenciaPesos`, `fibonacci.ts` (~450 linhas) + `docs/teorias_analise_padroes.md`.

---

## Fase 4 — Qualidade de código

### 4.1 Extrair `resolverEstrategia()`
**Arquivo:** `src/domain/generate-modules/index.ts`

As flags E0-E4 são calculadas duas vezes (linhas 90-120 e 511-557) com ~15 aliases cada. Extrair função única.

### 4.2 Remover parâmetro não usado `_evitaCal`
**Arquivo:** `src/domain/generate-modules/weights.ts`

`calculateWeights` recebe `_evitaCal` sem usar.

---

## Fase 5 — Higiene do repositório

### 5.1 Parar de versionar `node_modules/`, `dist/`, `.astro/`
```bash
git rm -r --cached node_modules dist .astro
git commit -m "chore: parar de versionar node_modules/dist/.astro"
```

### 5.2 Mover arquivos soltos da raiz para `docs/`
`debug-strategy.mjs`, `debug-test.mjs`, `correcoes-calculos-v3.patch`, `AUDITORIA_...md`, `RELATORIO_...md`, `checklist-lancamento.md`.

### 5.3 Remover caminho local de `.superpowers/sdd/plano_de_correcoes/progress.md`

### 5.4 Fixar versões no `package.json`
`@biomejs/biome ^1.0.0` e `@playwright/test ^1.0.0` são ranges largos.

---

## Fase 6 — Dados desatualizados

### 6.1 Atualizar `public/data/*.json`
Mega-Sena: 3091 → 3099 (15/12/2026). Quina, Lotofácil, Lotomania também atrasados.

### 6.2 Workflow CI falhar quando dados antigos
Fazer `data:check` bloquear ou abrir issue quando defasagem > ~3 dias.

---

## Ordem de execução sugerida

1. Fase 1 (itens 1.1–1.6) — bloqueia tudo o resto
2. Fase 6 (dados) — pode ser feita em paralelo
3. Fase 2 (shrinkage/teto) — depende do #1 estar correto
4. Fase 3 (limpeza rótulos/código morto)
5. Fase 4 (qualidade de código)
6. Fase 5 (higiene do repo)
