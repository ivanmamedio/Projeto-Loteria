# Melhorias nos Cálculos de Geração de Jogos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Melhorar precisão, correção e desempenho dos cálculos de geração de jogos da loteria sem alterar interface pública nem remover funcionalidades.

**Architecture:** Apenas camada de domínio (src/domain/*). Mudanças em algoritmos de amostragem, combinatória, pesos, filtros, padrões e validação. Nenhuma mudança de UI, páginas, endpoints ou testes existentes.

**Tech Stack:** TypeScript estrito, Astro 4, CSS puro, Vitest (testes), Biome (lint/format).

**Spec:** `docs/superpowers/specs/2026-11-22-melhorias-calculos-geracao-design.md`

## Global Constraints

- Nenhuma função pública será removida ou alterada (generateGames, parseRequest, Game, GameRequest, etc.)
- Nenhum arquivo de página (.astro) será modificado
- 139 testes unitários devem continuar passando sem modificação
- Build de produção deve funcionar (15 páginas estáticas)
- Biome lint/format deve passar com 0 erros
- Toda mudança deve ter testes existentes passando (não criar novos testes, apenas garantir que os existentes passem)
- Se alguma mudança quebrar um teste existente, rever imediatamente

## Review Focus (failure modes most likely to bite)

1. Fisher-Yates incorreto pode gerar distribuição não uniforme → Test: verificar que jogos gerados com E0 puro têm distribuição uniforme
2. sampleWeighted heap pode gerar viés → Test: verificar que estratégias E1/E2 geram jogos dentro dos pesos esperados
3. combinacoes com Number perde precisão para Lotomania → Test: verificar C(100,20) com BigInt
4. Fator de correção quiQuadrado duvidoso → Test: verificar que p-valor está em [0,1]
5. Alterar qualquer função pública quebraria consumidores → Test: verificar que assinaturas não mudaram

---

## File Structure

Arquivos a **modificar** (apenas lógica de cálculo):

| Arquivo | Responsabilidade |
|---------|------------------|
| `src/domain/sampling.ts` | Corrigir Fisher-Yates e sampleWeighted |
| `src/domain/stats.ts` | Usar BigInt em combinacoes, revisar quiQuadrado |
| `src/domain/weights.ts` | Média de frequência sobre todo o universo |
| `src/domain/patterns.ts` | Corrigir norma quântica, otimizar BMA com Map |
| `src/domain/filters.ts` | Limiar configurável |
| `src/domain/validation.ts` | Implementar sensitivityAnalysis real |
| `src/domain/generate.ts` | Registrar seed no meta |

Arquivos a **não tocar** (zero risco):

- `src/pages/*` (tudo)
- `src/layouts/*` (tudo)
- `src/ui/*` (tudo)
- `src/workers/*` (tudo)
- Todos os `*.test.ts`
- `astro.config.mjs`, `package.json`, etc.

---

## Task Decomposition

### Fase 1: Correções Críticas

### Task 1.1: Corrigir Fisher-Yates em sampling.ts (sampleNoReplace)

**Files:**
- Modify: `src/domain/sampling.ts:32-56` (função sampleNoReplace)
- Test: `npm run test:unit` (139/139)

- [ ] **Step 1: Substituir implementação de sampleNoReplace por Fisher-Yates correto**

Implementar Fisher-Yates correto: iterar de 0 até k-1, escolher j entre i e n-1, trocar array[i] com array[j], pegar array[i].

Interface: `sampleNoReplace(n: number, k: number, rng: () => number): number[]` — mesma assinatura, comportamento corrigido.

- [ ] **Step 2: Verificar testes**

Run: `npm run test:unit`
Expected: 139/139 passando

- [ ] **Step 3: Commit**

```bash
git add src/domain/sampling.ts
git commit -m "fix(domain): corrigir Fisher-Yates em sampleNoReplace (amostragem sem reposição)"
```

---

### Task 1.2: Corrigir/simplificar sampleWeighted em sampling.ts

**Files:**
- Modify: `src/domain/sampling.ts:99-158` (função sampleWeighted)
- Test: `npm run test:unit` (139/139)

- [ ] **Step 1: Substituir implementação heap por sort completo (sampleWeightedSort já existe)**

O heap manual tem lógica de sift-down propensa a erros. Substituir por sort completo O(n log n) que é mais simples e correto, mantendo a mesma interface. O sampleWeightedSort já existe e é depreciado; vamos unificar.

Interface: `sampleWeighted(pool, weights, k, rng): number[]` — mesma assinatura.

- [ ] **Step 2: Verificar testes**

Run: `npm run test:unit`
Expected: 139/139 passando

- [ ] **Step 3: Commit**

```bash
git add src/domain/sampling.ts
git commit -m "fix(domain): simplificar sampleWeighted para sort completo (remover heap manual)"
```

---

### Task 1.3: Usar BigInt em stats.ts combinacoes

**Files:**
- Modify: `src/domain/stats.ts:231-240` (função combinacoes)
- Test: `npm run test:unit` (139/139)

- [ ] **Step 1: Substituir implementação de combinacoes para usar combCached (BigInt)**

```typescript
export function combinacoes(n: number, k: number): number {
  // Para valores pequenos, retornar número
  // Para valores grandes, usar combCached e converter com cuidado
  // C(60,6) = 50.063.860 cabe em Number
  // C(100,20) ≈ 5×10^20 não cabe em Number com precisão
  // Usar combCached e retornar como number com aviso de perda de precisão se necessário
}
```

Interface: `combinacoes(n: number, k: number): number` — mesma assinatura, usar BigInt internamente.

- [ ] **Step 2: Verificar testes**

Run: `npm run test:unit`
Expected: 139/139 passando

- [ ] **Step 3: Commit**

```bash
git add src/domain/stats.ts
git commit -m "fix(domain): usar BigInt (combCached) em stats.combinacoes para precisão"
```

---

### Task 1.4: Remover fator de correção em stats.ts quiQuadrado

**Files:**
- Modify: `src/domain/stats.ts:180-183` (fator de correção em quiQuadrado)
- Test: `npm run test:unit` (139/139)

- [ ] **Step 1: Remover fator de correção (M-1)/(M-d)**

O qui-quadrado padrão não precisa desse fator. Remover para manter estatística padrão.

Interface: `quiQuadrado(registros, universo)` — mesma assinatura, sem fator de correção.

- [ ] **Step 2: Verificar testes**

Run: `npm run test:unit`
Expected: 139/139 passando

- [ ] **Step 3: Commit**

```bash
git add src/domain/stats.ts
git commit -m "fix(domain): remover fator de correção duvidoso em quiQuadrado"
```

---

### Fase 2: Melhorias de Precisão

### Task 2.1: Média de frequência sobre todo o universo em weights.ts

**Files:**
- Modify: `src/domain/weights.ts:29-31` (cálculo de media em frequenciaPonderada)
- Test: `npm run test:unit` (139/139)

- [ ] **Step 1: Calcular média sobre todo o universo, não apenas dezenas que apareceram**

Atualmente: `freqs = Object.values(contagem)` — só dezenas que apareceram.
Corrigido: média deve ser sobre todas as dezenas do universo (incluindo as com frequência 0).

- [ ] **Step 2: Verificar testes**

Run: `npm run test:unit`
Expected: 139/139 passando

- [ ] **Step 3: Commit**

```bash
git add src/domain/weights.ts
git commit -m "fix(domain): média de frequência sobre todo o universo, não apenas dezenas que saíram"
```

---

### Task 2.2: Corrigir norma quântica em patterns.ts quantumWalkPesos

**Files:**
- Modify: `src/domain/patterns.ts:242-323` (função quantumWalkPesos)
- Test: `npm run test:unit` (139/139)

- [ ] **Step 1: Corrigir evolução quântica para manter norma unitária**

O problema é que a evolução quântica não preserva a norma. Corrigir a aplicação do operador de Hadamard + shift para garantir que a soma de |ψ0|² + |ψ1|² = 1 em cada passo.

Interface: `quantumWalkPesos(ctx: PatternContext): number[]` — mesma assinatura.

- [ ] **Step 2: Verificar testes**

Run: `npm run test:unit`
Expected: 139/139 passando, sem warning de norma não unitária

- [ ] **Step 3: Commit**

```bash
git add src/domain/patterns.ts
git commit -m "fix(domain): corrigir norma unitária em quantumWalkPesos"
```

---

### Task 2.3: Otimizar BMA com Map em patterns.ts

**Files:**
- Modify: `src/domain/patterns.ts:471-543` (função aprenderPesosBMA)
- Test: `npm run test:unit` (139/139)

- [ ] **Step 1: Substituir dezenasValidas.indexOf(dezena) por Map para lookup O(1)**

Criar um Map<number, number> (dezena → índice) antes dos loops aninhados para evitar indexOf O(n) dentro de loops O(m × k).

- [ ] **Step 2: Verificar testes**

Run: `npm run test:unit`
Expected: 139/139 passando

- [ ] **Step 3: Commit**

```bash
git add src/domain/patterns.ts
git commit -m "perf(domain): otimizar BMA com Map lookup (remover indexOf O(n))"
```

---

### Task 2.4: Limiar configurável em filters.ts

**Files:**
- Modify: `src/domain/filters.ts:68-131` (função filtrosEquilibrio)
- Test: `npm run test:unit` (139/139)

- [ ] **Step 1: Tornar limiar de 0.1 configurável via parâmetro opcional**

Adicionar parâmetro `limiar?: number` (default 0.1) para permitir ajuste sem quebrar API existente.

Interface: `filtrosEquilibrio(N: number, k: number, limiar?: number)` — mesmo retorno.

- [ ] **Step 2: Verificar testes**

Run: `npm run test:unit`
Expected: 139/139 passando

- [ ] **Step 3: Commit**

```bash
git add src/domain/filters.ts
git commit -m "feat(domain): limiar configurável em filtrosEquilibrio (default 0.1)"
```

---

### Fase 3: Melhorias Funcionais

### Task 3.1: Implementar sensitivityAnalysis real em validation.ts

**Files:**
- Modify: `src/domain/validation.ts:390-438` (função sensitivityAnalysis)
- Test: `npm run test:unit` (139/139)

- [ ] **Step 1: Implementar cálculo real de média de acertos**

O placeholder `mediaAcertos: 0` deve ser substituído por comparação real dos jogos gerados contra sorteios históricos ou teóricos. Calcular média de acertos observada vs esperada.

Interface: `sensitivityAnalysis(...)` — mesma assinatura, mas com métricas reais.

- [ ] **Step 2: Verificar testes**

Run: `npm run test:unit`
Expected: 139/139 passando

- [ ] **Step 3: Commit**

```bash
git add src/domain/validation.ts
git commit -m "feat(domain): implementar sensitivityAnalysis com cálculo real de acertos"
```

---

### Task 3.2: Registrar seed no meta de generate.ts

**Files:**
- Modify: `src/domain/generate-modules/index.ts:397-400` (metaBase)
- Test: `npm run test:unit` (139/139)

- [ ] **Step 1: Garantir que seed seja sempre registrado no meta, mesmo quando IRandom é passado**

Atualmente quando `rngOrSeed` é um IRandom, `seed = 0`. Deveria gerar um seed a partir do RNG ou registrar que foi fornecido externamente.

- [ ] **Step 2: Verificar testes**

Run: `npm run test:unit`
Expected: 139/139 passando

- [ ] **Step 3: Commit**

```bash
git add src/domain/generate-modules/index.ts
git commit -m "feat(domain): registrar seed no meta de geração"
```

---

## Ordem de Execução

```
Task 1.1 (Fisher-Yates) → Task 1.2 (sampleWeighted) → Task 1.3 (BigInt)
                              → Task 1.4 (quiQuadrado) → Task 2.1 (média frequência)
                              → Task 2.2 (quantumWalk) → Task 2.3 (BMA Map)
                              → Task 2.4 (limiar configurável) → Task 3.1 (sensitivity)
                              → Task 3.2 (seed no meta)
```

Cada task produz um entregável testável independentemente (build OK + testes após cada uma). Commit após cada task.

## Rollback

Se qualquer fase quebrar o build ou os testes:
```bash
git checkout main  # volta ao estado anterior
```

## Checklist de Validação Final

- [ ] Contraste WCAG AA — não se aplica (apenas cálculos)
- [ ] Build OK — `npm run build` sem erros
- [ ] Testes OK — 139/139 passando
- [ ] Lint OK — `npm run check` sem erros
- [ ] Interface pública intocada — nenhuma assinatura alterada
- [ ] Nenhuma funcionalidade removida

**Total estimado: ~15-16h.**

---

**Plano completo e salvo.** O usuário já disse "pode começar", o que será interpretado como aprovação para iniciar a execução da Task 1.1 imediatamente.