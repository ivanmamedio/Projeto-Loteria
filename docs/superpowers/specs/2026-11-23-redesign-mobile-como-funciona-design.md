# 📱 Design Doc — Redesign Mobile Página Como Funciona

**Data:** 2026-11-23  
**Versão do projeto:** 0.1.0  
**Branch:** main  
**Status:** Em execução  

---

## Resumo Executivo

O usuário relatou que a página "como-funciona" está com conteúdo lado a lado no mobile (aside + content-grid lado a lado), causando problema de leitura.

O problema: o `content-grid` usa `display: grid` com duas colunas (aside + content), mas não há media query para empilhar em mobile.

## O que será alterado

### 1. Media query 480px (global.css)
Adicionar:
- `.content-grid { grid-template-columns: 1fr; }`
- `.content-grid > aside, .section > .content { width: 100%; }`

### 2. Media query 320px (global.css)
Mesmo que 480px, manter tudo em coluna única.

### Arquivo a modificar
- `src/styles/global.css` — adicionar regras para `content-grid` em 480px e 320px

---

## Checklist de validação

- [ ] Build OK (`npm run build`)
- [ ] Testes OK (139/139)
- [ ] Lint OK (0 erros)
- [ ] Mobile com tudo em coluna única

---

**Aprovação:** O usuário reportou que o mobile está espremido. Considerando aprovação implícita para corrigir.