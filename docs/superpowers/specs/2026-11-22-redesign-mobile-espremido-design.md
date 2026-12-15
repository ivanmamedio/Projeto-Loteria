# 📱 Design Doc — Redesign Mobile Sem Espremer · Projeto-Loteria

**Data:** 2026-11-22  
**Versão do projeto:** 0.1.0  
**Branch:** main  
**Status:** Em execução  

---

## Problema

O usuário reporta que o mobile está com informações "espremidas e ilegíveis de mais". O problema é que em telas menores (especialmente 480px e 320px), vários elementos ainda ficam lado a lado (2 colunas), tornando difícil de ler em telas pequenas.

Especificamente:
- Em 480px: `.modality-btn` e `.modality-card` têm `min-width: calc(50% - var(--space-2))`, ficando lado a lado
- Em 320px: mesmo problema, botões em 48% cada um
- Alguns elementos podem estar lado a lado quando deveriam estar empilhados

## Objetivo

Deixar o mobile com tudo em **coluna única (empilhado verticalmente)**, não lado a lado como no desktop. Cada elemento deve ocupar a largura total disponível, com espaçamento adequado entre eles.

---

## Alterações a fazer

### 1. Media query 480px

| Elemento | Antes | Depois |
|----------|-------|--------|
| `.modality-btn` | `min-width: calc(50% - var(--space-2))` | `min-width: 100%` |
| `.modality-card` | `min-width: calc(50% - var(--space-2))` | `min-width: 100%` |
| `.number-grid` | `repeat(auto-fill, minmax(44px, 1fr))` | `repeat(auto-fill, minmax(44px, 1fr))` (manter, já é OK) |
| Outros | já em 1 coluna | manter |

### 2. Media query 320px

| Elemento | Antes | Depois |
|----------|-------|--------|
| `.modality-btn` | `min-width: 48%` | `min-width: 100%` |
| `.modality-card` | `min-width: 48%` | `min-width: 100%` |
| Outros | já em 1 coluna | manter |

---

## Arquivos a modificar

| Arquivo | Mudança |
|---------|---------|
| `src/styles/global.css` | Ajustar media queries de 480px e 320px para tudo em coluna única |

---

## Checklist de validação

- [ ] Build OK (`npm run build` → 15 páginas)
- [ ] Testes OK (139/139)
- [ ] Lint OK (0 erros)
- [ ] Mobile com tudo em coluna única (não lado a lado)
- [ ] Espaçamento adequado entre elementos
- [ ] Touch targets 44×44px mantidos
- [ ] Dark mode mantido

---

**Aprovação:** O usuário solicitou explicitamente: "no mobile as informações ainda estão espremidas, elas devem ficar uma em baixo da outra e não lado a lado como na versão pc. Não altere nada na versão de pc apenas no mobile, uma informação em baixo da outra". Considerando aprovação implícita para prosseguir.