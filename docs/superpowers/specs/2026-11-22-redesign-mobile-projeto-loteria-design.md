# 📱 Design Doc — Melhoria Mobile · Projeto-Loteria

**Data:** 2026-11-22  
**Versão do projeto:** 0.1.0  
**Branch:** main  
**Status:** ✅ Em execução  

---

## Resumo Executivo

O usuário relatou que o mobile está com informações "espremidas e ilegíveis de mais". A causa raiz está nas media queries do `src/styles/global.css`:

1. **320px**: `--container-padding: 0.75rem` é muito pequeno, deixando o conteúdo grudado nas bordas.
2. **480px**: Não há media query específica, então o site usa regras de 768px que não são ideais para telas menores.
3. **Espaçamento geral**: Pouco espaço entre elementos, dificultando a leitura.

O objetivo é deixar o mobile mais legível, com espaçamento adequado, não "espremido", mantendo a usabilidade.

---

## O que será alterado

### 1. Media query 480px (nova)
Criar media query para 480px com:
- container-padding: 1rem (não 0.75rem que é muito pequeno)
- h1: text-2xl (menor que 768px, mas legível)
- h2: text-xl
- grid-2, grid-3, grid-4: 1 coluna (para evitar espremimento)
- hero-actions em coluna com botões width: auto
- controls-grid em 1 coluna
- footer em 1 coluna
- texto com line-height adequado

### 2. Media query 320px (ajustar)
- container-padding: 1rem (não 0.75rem que é muito pouco)
- modality-btn/modal-card: 100% (uma por linha, não 48% que fica espremido)
- hero-actions em coluna com botões width: 100% (mais fáceis de clicar)
- número-grid: repeat(auto-fill, minmax(44px, 1fr)) já está OK
- textos com espaçamento adequado

### 3. Melhorias de legibilidade globais para mobile
- Linhas de texto com leading-relaxed ou leading-loose
- Espaçamento entre seções adequado
- Botões com tamanho mínimo 44px (acessibilidade)

### Arquivos a modificar
- `src/styles/global.css` — ajustar media queries de 480px e 320px

---

## Checklist de validação

- [ ] Build OK (`npm run build` → 15 páginas)
- [ ] Testes OK (139/139)
- [ ] Lint OK (0 erros)
- [ ] Mobile mais legível, sem texto espremido
- [ ] Espaçamento adequado entre elementos
- [ ] Touch targets 44×44px mantidos
- [ ] Dark mode mantido

---

**Aprovação:** O usuário solicitou "depois quero que revisa a parte mobile do site e deixe o mais próximo da versão para pc." e agora relatou que está "espremido e ilegível de mais". Considerando aprovação implícita para prosseguir com as correções.