# Redesign Visual Páginas Dados e Sobre — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Melhorar a apresentação visual do texto nas páginas `/dados/` e `/sobre/` (títulos, parágrafos, listas, tabelas, cards) mantendo o design system existente (teal + âmbar + neutros Stone) e sem alterar lógica, dados ou funcionalidade.

**Architecture:** Apenas camada de apresentação (classes HTML + CSS auxiliares). Nenhuma mudança de lógica, endpoints, testes ou páginas além de `dados.astro` e `sobre.astro`.

**Tech Stack:** Astro 4, CSS puro com design tokens existentes, HTML semântico.

**Spec:** `docs/superpowers/specs/2026-11-22-redesign-visual-paginas-dados-sobre-design.md`

## Global Constraints

- Nenhuma função pública será removida ou alterada
- Nenhum arquivo de página além de `dados.astro` e `sobre.astro` será modificado
- 139 testes unitários devem continuar passando
- Build de produção deve funcionar (15 páginas estáticas)
- Biome lint/format deve passar com 0 erros
- Toda classe CSS nova deve usar variáveis de `tokens.css` (não hardcoded cores)

## Review Focus

1. Classes CSS novas conflitando com classes existentes → inspecionar visualmente
2. Cores hardcoded que quebram o design system → todas as cores novas devem usar `var(--color-*)`
3. Dark mode mantido → testar em `data-theme="dark"`
4. Touch targets mínimos 44×44px para botões/links

---

## File Structure

Arquivos a **modificar**:

| Arquivo | Responsabilidade |
|---------|------------------|
| `src/styles/global.css` | Adicionar classes utilitárias de apresentação de texto (títulos de seção, listas estilizadas, tabelas refinadas, badges de modalidade) |
| `src/pages/dados.astro` | Aplicar classes em hero, cards de modalidade, tabelas, listas, seções |
| `src/pages/sobre.astro` | Aplicar classes em hero, listas de princípios, seções de fonte/licença |

---

## Task Decomposition

### Task 1: Criar classes CSS de apresentação de texto em global.css

**Files:**
- Modify: `src/styles/global.css` (adicionar seção "Tipografia e apresentação de texto")
- Test: `npm run build`

- [ ] **Step 1: Adicionar classes de título de seção**

```css
.section-title {
  font-size: clamp(var(--text-2xl), 4vw, var(--text-3xl));
  font-weight: 800;
  line-height: var(--leading-tight);
  letter-spacing: -0.02em;
  color: var(--color-neutral-900);
  margin-bottom: var(--space-6);
  position: relative;
  display: inline-block;
}
.section-title::after {
  content: "";
  position: absolute;
  left: 0;
  bottom: -var(--space-2);
  width: var(--space-6);
  height: 3px;
  background: var(--color-primary);
  border-radius: var(--radius-full);
}
```

- [ ] **Step 2: Adicionar classes de lista estilizada**

```css
.list-premium {
  list-style: none;
  padding: 0;
  margin: 0;
}
.list-premium li {
  position: relative;
  padding-left: var(--space-8);
  margin-bottom: var(--space-4);
  line-height: var(--leading-relaxed);
}
.list-premium li::before {
  content: "";
  position: absolute;
  left: 0;
  top: var(--space-1);
  width: var(--space-3);
  height: var(--space-3);
  background: var(--color-primary);
  border-radius: var(--radius-full);
}
```

- [ ] **Step 3: Adicionar classes de tabela refinada**

```css
.table-premium {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
}
.table-premium th {
  background: var(--color-neutral-50);
  color: var(--color-neutral-700);
  font-weight: 600;
  text-transform: uppercase;
  font-size: var(--text-xs);
  letter-spacing: 0.05em;
  padding: var(--space-3) var(--space-4);
  text-align: left;
  border-bottom: 2px solid var(--color-border);
}
.table-premium td {
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-neutral-200);
  color: var(--color-text);
}
.table-premium tr:hover td {
  background: var(--color-neutral-50);
}
```

- [ ] **Step 4: Adicionar classe de badge de modalidade**

```css
.modal-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-1);
  padding: var(--space-1) var(--space-3);
  background: var(--color-primary-pale);
  color: var(--color-primary);
  border-radius: var(--radius-full);
  font-size: var(--text-xs);
  font-weight: 600;
}
```

- [ ] **Step 5: Verificar build**

Run: `npm run build`
Expected: 15 páginas estáticas sem erros

- [ ] **Step 6: Commit**

```bash
git add src/styles/global.css
git commit -m "feat(design): adicionar classes de apresentação de texto em global.css"
```

---

### Task 2: Redesign visual da página dados.astro

**Files:**
- Modify: `src/pages/dados.astro` (apenas classes HTML)
- Test: `npm run build`

- [ ] **Step 1: Atualizar hero**

- `<section class="page-header section-highlight">` → manter
- `<h1 class="display-heading">` → manter (já existe)
- Adicionar classe `.section-title` ao h1 se não estiver usando display-heading

- [ ] **Step 2: Atualizar cards de modalidade**

- `<div class="data-card card-premium">` → manter card-premium
- Adicionar `<span class="modal-badge">` com nome da modalidade
- Título `<h3>` → `font-weight: 700`, cor `--color-primary`
- Subtítulo → cor `--color-neutral-600`

- [ ] **Step 3: Atualizar data-notes (fonte e licença)**

- `<div class="data-notes bg-section-alt">` → manter
- `<h3>` → usar `.section-title` ou estilo similar
- Links → cor `--color-primary`, hover `--color-primary-hover`

- [ ] **Step 4: Atualizar tabelas de concursos**

- `<table class="data-table">` → adicionar classe `.table-premium`
- `<th>` → estilizado com fundo `--color-neutral-50`
- `<td>` → padding maior, borda sutil
- `.dezenas-cell` → manter bolas coloridas
- `.badge` → manter cores de acerto

- [ ] **Step 5: Atualizar cards técnicos (informações técnicas)**

- `<div class="card card-premium">` → manter
- `<h3>` → cor `--color-primary`, peso 700
- Lista → usar `.list-premium`

- [ ] **Step 6: Verificar build**

Run: `npm run build`
Expected: 15 páginas estáticas sem erros

- [ ] **Step 7: Commit**

```bash
git add src/pages/dados.astro
git commit -m "feat(design): melhorar apresentação visual da página dados"
```

---

### Task 3: Redesign visual da página sobre.astro

**Files:**
- Modify: `src/pages/sobre.astro` (apenas classes HTML)
- Test: `npm run build`

- [ ] **Step 1: Atualizar hero**

- `<section class="page-header section-highlight">` → manter
- `<h1 class="display-heading">` → manter
- Subtítulo → cor `--color-neutral-600`, espaçamento maior

- [ ] **Step 2: Atualizar lista de princípios**

- `<ul>` → adicionar classe `.list-premium`
- `<li>` → manter, ganha o bullet colorido do `.list-premium`
- `<strong>` → cor `--color-primary`

- [ ] **Step 3: Atualizar seção fontes e licença**

- `<h2>` → usar `.section-title` ou estilo similar
- Parágrafo → espaçamento maior, cor `--color-text`

- [ ] **Step 4: Verificar build**

Run: `npm run build`
Expected: 15 páginas estáticas sem erros

- [ ] **Step 5: Commit**

```bash
git add src/pages/sobre.astro
git commit -m "feat(design): melhorar apresentação visual da página sobre"
```

---

### Task 4: Validação final

**Files:**
- Test: `npm run build`, `npm run test:unit`, `npm run check`

- [ ] **Step 1: Build de produção**

Run: `npm run build`
Expected: 15 páginas estáticas, sem erros

- [ ] **Step 2: Testes unitários**

Run: `npm run test:unit`
Expected: 139/139 testes passando

- [ ] **Step 3: Lint/format**

Run: `npm run check`
Expected: 0 erros, 74 arquivos

- [ ] **Step 4: Commit final**

```bash
git add -A
git commit -m "feat(design): validação final das páginas dados e sobre"
```

---

## Ordem de Execução

```
Task 1 (classes CSS) → Task 2 (dados.astro) → Task 3 (sobre.astro) → Task 4 (validação)
```

Cada task produz um entregável testável (build OK após cada uma). Commit após cada task.

## Rollback

```bash
git checkout main
```

**Total estimado: ~4-6h.**

---

**Plano completo e salvo em `docs/superpowers/plans/2026-11-22-redesign-visual-paginas-dados-sobre.md`.**

O usuário já autorizou ("da uma melhorada"). Posso começar a execução da Task 1 imediatamente.