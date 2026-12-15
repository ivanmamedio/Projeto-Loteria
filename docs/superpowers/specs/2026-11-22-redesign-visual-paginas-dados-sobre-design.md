# 🎨 Design Doc — Melhoria Visual Páginas /dados/ e /sobre/

**Data:** 2026-11-22  
**Projeto:** Projeto-Loteria  
**Escopo:** Apenas apresentação visual do texto nas páginas `/dados/` e `/sobre/`  
**Status:** ✅ Aguardando aprovação (usuário solicitou "melhorar o visual do texto")  

---

## Objetivo

Melhorar a apresentação visual do texto nas páginas `/dados/` e `/sobre/` sem alterar a estrutura, conteúdo ou funcionalidade. O design system existente (teal + âmbar + neutros Stone) é mantido.

## O que NÃO muda

- Estrutura HTML das páginas
- Conteúdo textual
- Lógica de dados (carregamento de JSONs, tabelas, etc.)
- Cores principais do design system (teal, âmbar, Stone)
- Componentes existentes (btn, card, etc.)

## O que MELHORA (apenas visual de texto)

| Elemento | Problema Atual | Melhoria |
|----------|---------------|----------|
| Títulos de seção (h2) | Tamanho médio, sem destaque | Títulos maiores, peso 700-800, cor teal, com linha inferior sutil |
| Parágrafos | Texto denso, espaçamento apertado | Espaçamento entre linhas (leading-relaxed), margem inferior maior |
| Listas (princípios, fontes) | Lista simples sem estilo | Ícones ou marcadores estilizados, espaçamento entre itens |
| Cards de modalidade | Texto simples | Título com peso maior, subtítulo em cor secundária, badge de modalidade |
| Tabelas (dicionário, concursos) | Cabeçalho simples | Cabeçalho com fundo sutil, zebra-striping, destaque na linha selecionada |
| Seções de fundo alternado | Sem distinção visual clara | Separadores sutis entre blocos, ícones decorativos |
| Hero (sobre/dados) | Título padrão | Título display-heading já existe, manter; subtítulo com destaque |

## Arquivos a modificar

| Arquivo | Mudança |
|---------|---------|
| `src/pages/dados.astro` | Classes HTML em hero, cards, tabelas, listas, seções |
| `src/pages/sobre.astro` | Classes HTML em hero, listas de princípios, seções de fonte/licença |
| `src/styles/global.css` | Classes CSS auxiliares para apresentação de texto (se necessário) |

## Checklist de validação

- [ ] Build OK (`npm run build` → 15 páginas)
- [ ] Testes OK (139/139)
- [ ] Lint OK (0 erros)
- [ ] Nenhuma lógica alterada
- [ ] Nenhuma classe CSS removida (apenas adicionadas)

---

**Aprovação:** O usuário já solicitou "da uma melhorada no visual dessas duas páginas". Considerando aprovação implícita para prosseguir com design e execução.