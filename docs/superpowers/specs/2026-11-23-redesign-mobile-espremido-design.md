# 📱 Design Doc — Redesign Mobile (sem espremer) · Projeto-Loteria

**Data:** 2026-11-23  
**Versão do projeto:** 0.1.0  
**Branch:** main  
**Status:** Em execução  

---

## Resumo Executivo

O usuário relatou que o mobile ainda está com informações "espremidas e ilegíveis". O problema é que em telas menores (480px e 320px), alguns elementos ainda ficam lado a lado, deixando o texto apertado e difícil de ler.

O objetivo é fazer com que **TUDO** no mobile fique em coluna única (empilhado verticalmente), com espaçamento adequado entre os elementos, sem nada ficar espremido.

---

## O que será alterado

### 1. Media query 480px (global.css)
Todos os elementos devem ir para coluna única:

| Elemento | Antes | Depois |
|----------|-------|--------|
| `.modality-btn`, `.modality-card` | `min-width: 100%` (já está) | manter |
| `.hero-actions` | `flex-direction: column` (já está) | manter |
| `.controls-grid` | `grid-template-columns: 1fr` (já está) | manter |
| `.controls-actions .btn` | `width: 100%` (já está) | manter |
| Todos os outros elementos | manter como estão | manter |

**Problema principal:** Alguns elementos ainda podem estar lado a lado. Precisamos garantir que TODOS os elementos em 480px estejam em coluna única.

### 2. Media query 320px (global.css)
Já está com `min-width: 100%` para botões e cards. Manter.

### 3. Melhorias de espaçamento para mobile
Adicionar mais espaçamento entre elementos para não ficar "espremido":
- Mais `margin-bottom` entre seções
- Mais `padding` dentro dos cards
- Textos com `line-height` maior para melhor legibilidade

### Arquivos a modificar

| Arquivo | Mudança |
|---------|---------|
| `src/styles/global.css` | Ajustar media queries de 480px e 320px para tudo em coluna única com mais espaçamento |

---

## Checklist de validação

- [ ] Build OK (`npm run build` → 15 páginas)
- [ ] Testes OK (139/139)
- [ ] Lint OK (0 erros)
- [ ] Mobile com tudo em coluna única (não lado a lado)
- [ ] Espaçamento adequado entre elementos (não espremido)
- [ ] Touch targets 44×44px mantidos
- [ ] Dark mode mantido

---

**Aprovação:** O usuário relatou que o mobile ainda está espremido e ilegível. Considerando aprovação implícita para prosseguir com as correções.