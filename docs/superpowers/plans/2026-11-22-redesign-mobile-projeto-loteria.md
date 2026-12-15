# Redesign Mobile · Projeto-Loteria — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Melhorar a legibilidade do mobile, removendo o efeito "espremido" — aumentar espaçamento, melhorar tipografia e ajustar media queries para telas pequenas.

**Architecture:** Apenas camada de apresentação (CSS puro em `src/styles/global.css`). Nenhuma mudança de lógica, HTML, ou funcionalidade.

**Tech Stack:** Astro 4, CSS puro com design tokens, HTML semântico.

**Spec:** `docs/superpowers/specs/2026-11-22-redesign-visual-paginas-dados-sobre-design.md`

## Global Constraints

- Nenhuma função será removida ou alterada
- Nenhum arquivo HTML será modificado
- Apenas `src/styles/global.css` será modificado
- 139 testes unitários devem continuar passando
- Build de produção deve funcionar (15 páginas estáticas)
- Biome lint/format deve passar com 0 erros
- Todas as classes CSS devem usar variáveis de `tokens.css` (não hardcoded cores)
- Dark mode mantido, acessibilidade mantida (focus-visible, touch targets 44px)

## Review Focus

1. Espaçamento insuficiente entre elementos → texto espremido
2. Container-padding muito pequeno (0.75rem) → conteúdo grudado nas bordas
3. Falta de media query para 480px → regras de 768px não funcionam bem em telas pequenas
4. modal-btn/modal-card 48% em 320px → fica espremido

---

## Task Decomposition

### Task 1: Criar media query de 480px

**Files:**
- Modify: `src/styles/global.css` (adicionar media query entre 768px e 320px)
- Test: `npm run build`

- [ ] **Step 1: Adicionar media query de 480px**

Adicionar entre a media query de 768px e a de 320px:

```css
@media (max-width: 480px) {
  :root { --container-padding: 1rem; }
  h1 { font-size: var(--text-2xl); }
  h2 { font-size: var(--text-xl); }
  .section { padding: var(--space-8) 0; }
  .section-lg { padding: var(--space-10) 0; }
  .grid-2, .grid-3, .grid-4 { grid-template-columns: 1fr; }
  .hero-actions { flex-direction: column; align-items: center; }
  .hero-actions .btn { width: 100%; max-width: 320px; }
  .controls-grid { grid-template-columns: 1fr; }
  .controls-actions { flex-direction: column; }
  .controls-actions .btn { width: 100%; }
  .game-card { flex-direction: column; align-items: stretch; }
  .game-header, .game-numbers, .game-actions { width: 100%; justify-content: center; }
  .game-actions { justify-content: center; }
  .footer .container { grid-template-columns: 1fr; gap: var(--space-10); text-align: center; }
  .footer-brand { max-width: none; }
  .footer-bottom { flex-direction: column; text-align: center; }
  .nav-toggle-label { display: flex; }
}
```

- [ ] **Step 2: Verificar build**

Run: `npm run build`
Expected: build produz 15 páginas estáticas sem erros

- [ ] **Step 3: Commit**

```bash
git add src/styles/global.css
git commit -m "feat(design): adicionar media query de 480px para mobile legível"
```

---

### Task 2: Ajustar media query de 320px (menos espremido)

**Files:**
- Modify: `src/styles/global.css` (linha 874-886)
- Test: `npm run build`

- [ ] **Step 1: Ajustar container-padding para 1rem**

Substituir:
```css
:root { --container-padding: 0.75rem; }
```
Por:
```css
:root { --container-padding: 1rem; }
```

- [ ] **Step 2: Ajustar modality-btn/modal-card para 100% (uma por linha)**

Substituir:
```css
.modality-btn { min-width: 48%; }
.modality-card { min-width: 48%; }
```
Por:
```css
.modality-btn { min-width: 100%; }
.modality-card { min-width: 100%; }
```

- [ ] **Step 3: Ajustar hero-actions para coluna com botões width: 100%**

Substituir:
```css
.hero-actions { flex-wrap: wrap; gap: var(--space-3); justify-content: center; }
.hero-actions .btn { width: auto; }
```
Por:
```css
.hero-actions { flex-direction: column; align-items: center; gap: var(--space-3); }
.hero-actions .btn { width: 100%; max-width: 320px; }
```

- [ ] **Step 4: Ajustar controls para 1 coluna**

Substituir:
```css
.controls { grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); padding: var(--space-4); }
```
Por:
```css
.controls { grid-template-columns: 1fr; padding: var(--space-4); }
```

- [ ] **Step 5: Verificar build**

Run: `npm run build`
Expected: build produz 15 páginas estáticas sem erros

- [ ] **Step 6: Commit**

```bash
git add src/styles/global.css
git commit -m "feat(design): ajustar 320px para menos espremimento (container-padding 1rem, cards 100%, botões width 100%)"
```

---

### Task 3: Validação final — build, testes, lint

**Files:**
- Test: `npm run build`, `npm run test:unit`, `npm run check`

- [ ] **Step 1: Executar build de produção**

Run: `npm run build`
Expected: 15 páginas estáticas, sem erros

- [ ] **Step 2: Executar testes unitários**

Run: `npm run test:unit`
Expected: 139/139 testes passando

- [ ] **Step 3: Executar lint/format**

Run: `npm run check`
Expected: 0 erros, 74 arquivos

- [ ] **Step 4: Commit final**

```bash
git add -A
git commit -m "feat(design): validação final do redesign mobile"
```

---

## Ordem de Execução

```
Task 1 (media query 480px) → Task 2 (ajustar 320px) → Task 3 (validação)
```

Cada task produz um entregável testável (build OK após cada uma). Commit após cada task.

## Rollback

```bash
git checkout main  # volta ao estado anterior ao redesign mobile
```

**Total estimado: ≈ 2-3h.**

---

**Plano completo e salvo em `docs/superpowers/plans/2026-11-22-redesign-mobile-projeto-loteria.md`.**

O usuário já autorizou ("depois quero que revisa a parte mobile do site e deixe o mais próximo da versão para pc." e agora "da uma revisada nas páginas para mobile, as informações estão espremidas e ilegível de mais"). Posso começar a execução da Task 1 imediatamente.