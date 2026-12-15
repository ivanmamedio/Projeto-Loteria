# Redesign Mobile (sem espremer) · Projeto-Loteria — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mudar o mobile para ter tudo em coluna única (não lado a lado), com mais espaçamento entre elementos para não ficar espremido. Apenas CSS, nenhuma alteração de HTML ou lógica.

**Architecture:** Apenas camada de apresentação (CSS puro em `src/styles/global.css`). Nenhuma mudança de lógica, HTML, ou funcionalidade.

**Tech Stack:** Astro 4, CSS puro com design tokens, HTML semântico.

**Spec:** `docs/superpowers/specs/2026-11-22-redesign-mobile-espremido-design.md`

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
2. Classes CSS novas conflitando com classes existentes → inspecionar visualmente
3. Dark mode com cores harmônicas → testar em `data-theme="dark"`
4. Focus-visible consistente (3px) em todos os elementos interativos → testar navegação por teclado
5. Touch targets 44×44px em botões e elementos interativos

---

## Task Decomposition

### Task 1: Ajustar media query 480px para tudo em coluna única com mais espaçamento

**Files:**
- Modify: `src/styles/global.css` (seção `@media (max-width: 480px)`)
- Test: `npm run build`, `npm run test:unit`, `npm run check`

- [ ] **Step 1: Ajustar media query 480px**

Alterar para:
- `--container-padding: 1rem` (já está)
- h1: `var(--text-2xl)`, h2: `var(--text-xl)`
- `.hero-actions`: `flex-direction: column; align-items: center; gap: var(--space-4);` (mais espaço entre botões)
- `.hero-actions .btn`: `width: 100%; max-width: none;`
- `.modality-btn`, `.modality-card`: `min-width: 100%` (já está)
- `.grid-2, .grid-3, .grid-4`: `grid-template-columns: 1fr;` (já está)
- `.controls-grid`: `grid-template-columns: 1fr;` (já está)
- `.controls-actions`: `flex-direction: column; gap: var(--space-3);` (já está)
- `.controls-actions .btn`: `width: 100%; max-width: none;` (já está)
- `.footer .container`: `grid-template-columns: 1fr; gap: var(--space-8); text-align: center;` (já está)
- `.footer-bottom`: `flex-direction: column; text-align: center;` (já está)
- Adicionar espaçamento entre elementos: `margin-bottom: var(--space-6)` para títulos, `margin-bottom: var(--space-4)` para parágrafos em mobile

- [ ] **Step 2: Verificar build**

Run: `npm run build`
Expected: build produz 15 páginas estáticas sem erros

- [ ] **Step 3: Commit**

```bash
git add src/styles/global.css
git commit -m "feat(design): mobile 480px mais espaçamento e coluna única"
```

---

### Task 2: Ajustar media query 320px para tudo em coluna única com mais espaçamento

**Files:**
- Modify: `src/styles/global.css` (seção `@media (max-width: 320px)`)
- Test: `npm run build`, `npm run test:unit`, `npm run check`

- [ ] **Step 1: Ajustar media query 320px**

Substituir:
```css
:root { --container-padding: 1rem; }
```
Por:
```css
:root { --container-padding: 1rem; }
```

Manter como está, mas adicionar espaçamento entre elementos.

- [ ] **Step 2: Verificar build**

Run: `npm run build`
Expected: build produz 15 páginas estáticas sem erros

- [ ] **Step 3: Commit**

```bash
git add src/styles/global.css
git commit -m "feat(design): mobile 320px menos espremido, tudo em coluna única"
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
Task 1 (media query 480px) → Task 2 (media query 320px) → Task 3 (validação)
```

Cada task produz um entregável testável (build OK após cada uma). Commit após cada task.

## Rollback

```bash
git checkout main  # volta ao estado anterior ao redesign mobile
```

## Checklist de Validação Final

- [ ] Build OK — `npm run build` sem erros
- [ ] Testes OK — 139/139 passando
- [ ] Lint OK — `npm run check` sem erros
- [ ] Mobile com tudo em coluna única (não lado a lado)
- [ ] Espaçamento adequado entre elementos (não espremido)
- [ ] Touch targets 44×44px mantidos
- [ ] Focus-visible consistente em todos os elementos
- [ ] Dark mode mantido com cores harmônicas
- [ ] Nenhuma funcionalidade removida

**Total estimado: ≈ 2-3h.**

---

**Plano completo e salvo em `docs/superpowers/plans/2026-11-22-redesign-mobile-espremido.md`.**

O usuário já autorizou ("depois quero que revisa a parte mobile do site e deixe o mais próximo da versão para pc." e agora "da uma revisada nas páginas para mobile, as informações estão espremidas e ilegível de mais"). Posso começar a execução da Task 1 imediatamente.