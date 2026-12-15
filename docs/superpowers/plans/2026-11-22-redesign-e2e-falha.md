# Redesign E2E Falha Geração · Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Corrigir o E2E `filter flow generates games with meta` que falha porque o gerador não retorna jogos quando usa E3 com filtros.

**Architecture:** Apenas camada de apresentação e lógica de geração. Nenhuma mudança de UI.

**Tech Stack:** Astro 4, TypeScript, CSS puro.

**Spec:** `docs/superpowers/specs/2026-11-23-e2e-falha-generacao-design.md`

## Global Constraints

- Nenhuma função pública será removida ou alterada
- 139 testes unitários devem continuar passando
- Build de produção deve funcionar

## Review Focus

1. Worker falhando silenciosamente
2. Filtros muito restritivos para Quina com E3
3. Objeto opcoes não sendo passado corretamente

## Task Decomposition

### Task 1: Adicionar logging detalhado ao Web Worker

**Files:**
- Modify: `src/workers/generate.worker.ts`
- Test: `npm run build`, `npm run test:unit`

- [ ] **Step 1: Adicionar logging detalhado no worker**

Adicionar console.log em pontos críticos:
- Quando recebe a mensagem
- Quando inicia a geração
- Quando termina a geração
- Quando ocorre erro

Interface: Nenhuma mudança de interface, apenas logging interno.

- [ ] **Step 2: Verificar build**

Run: `npm run build`
Expected: build produz 15 páginas estáticas sem erros

- [ ] **Step 3: Commit**

```bash
git add src/workers/generate.worker.ts
git commit -m "fix(design): adicionar logging detalhado ao Web Worker"
```

---

### Task 2: Adicionar tratamento de erro no frontend

**Files:**
- Modify: `src/pages/index.astro`
- Test: `npm run build`, `npm run test:unit`

- [ ] **Step 1: Adicionar worker.onerror handler**

Adicionar listener para erros do worker que exibe mensagem ao usuário.

Interface: Nenhuma mudança de interface, apenas tratamento de erro.

- [ ] **Step 2: Adicionar validação de retorno vazio**

Se o worker retornar 0 jogos, exibir mensagem de erro ao usuário.

- [ ] **Step 3: Verificar build**

Run: `npm run build`
Expected: build produz 15 páginas estáticas sem erros

- [ ] **Step 4: Commit**

```bash
git add src/pages/index.astro
git commit -m "fix(design): adicionar tratamento de erro no Web Worker"
```

---

## Ordem de Execução

```
Task 1 (logging worker) → Task 2 (erro handler frontend)
```

Cada task produz um entregável testável (build OK após cada uma). Commit após cada task.

## Rollback

```bash
git checkout main  # volta ao estado anterior
```

## Checklist de Validação Final

- [ ] Build OK — `npm run build` sem erros
- [ ] Testes OK — 139/139 passando
- [ ] Lint OK — `npm run check` sem erros

**Total estimado: ≈ 1-2h.**

---

**Plano completo e salvo em `docs/superpowers/plans/2026-11-22-redesign-e2e-falha.md`.**

O usuário já autorizou ("depois quero que revisa a parte mobile do site e deixe o mais próximo da versão para pc." e agora "da uma revisada nas páginas para mobile, as informações estão espremidas e ilegível de mais."). Posso começar a execução da Task 1 imediatamente.