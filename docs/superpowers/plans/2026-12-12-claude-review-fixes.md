# Correções baseadas no review do Claude — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar as 8 correções sugeridas no review do Claude para melhorar coerência, navegação, transparência e precisão do site.

**Architecture:** Mudanças em páginas Astro, layout base, regras de domínio e módulos UI. Nenhuma alteração na lógica de geração de jogos.

**Tech Stack:** Astro 4, TypeScript strict, CSS puro (Design Tokens), Vitest.

**Spec:** Review do Claude (fornecido pelo usuário)

## Global Constraints

- Nenhuma alteração na lógica de geração (src/domain/generate*)
- Manter 139 testes passando
- Build de produção funcionando (15 páginas estáticas)
- Biome lint/format passando
- Manter honestidade matemática como diferencial

## Review Focus (failure modes most likely to bite)

1. **Navegação quebrada** — Links para `/metodologia` que não existe → Test: verificar que todos os links internos funcionam
2. **Import quebrado** — `stats-hero` não existe → Test: build não deve falhar, stats devem renderizar
3. **Preços desatualizados** — Hardcoded no HTML → Test: preços vêm de `rules.ts` com data de referência
4. **Contradição de discurso** — "Combinado = Recomendado" vs "nenhuma estratégia ajuda" → Test: texto neutro
5. **Dados JS-dependent** — "Carregando…" no HTML → Test: valores renderizados no build ou fallback visível

---

## File Structure

Arquivos a **modificar**:

| Arquivo | Responsabilidade |
|---------|------------------|
| `src/pages/index.astro` | Hero, cards de estratégia, stats, prices |
| `src/layouts/Base.astro` | Navegação (adicionar Metodologia ou remover links) |
| `src/pages/como-funciona.astro` | Adicionar aviso E3, unificar com metodologia |
| `src/domain/rules.ts` | Adicionar data de referência dos preços |
| `src/ui/stats-hero.ts` | **Criar** - módulo para carregar stats no cliente |
| `src/pages/privacidade.astro` | Mencionar PIX voluntário |
| `src/pages/termos.astro` | Mencionar PIX voluntário |
| `src/pages/sobre.astro` | Mover "PWA planejado" para roadmap |

---

## Task Decomposition

### Task 1: Criar módulo `stats-hero.ts` e corrigir stats do Hero

**Files:**
- Create: `src/ui/stats-hero.ts`
- Modify: `src/pages/index.astro` (import e uso)

**Interfaces:**
- `carregarStatsHero(): Promise<{ concursos: number; atualizado: string }>` — busca dados do JSON e atualiza DOM

- [ ] **Step 1: Criar `src/ui/stats-hero.ts`** com função para buscar total de concursos e última atualização
- [ ] **Step 2: Atualizar `index.astro`** para usar o módulo e renderizar fallback no HTML
- [ ] **Step 3: Verificar build e testes**
- [ ] **Step 4: Commit**

### Task 2: Corrigir contradição do card "Combinado" (Item 1)

**Files:**
- Modify: `src/pages/index.astro` (linhas ~420-432)

- [ ] **Step 1: Remover "Recomendado", "★", "Melhor para bolões sérios"**
- [ ] **Step 2: Trocar por "Configuração mais completa" sem juízo de valor**
- [ ] **Step 3: Verificar build e testes**
- [ ] **Step 4: Commit**

### Task 3: Adicionar aviso no E3 sobre divisão de prêmio (Item 2)

**Files:**
- Modify: `src/pages/como-funciona.astro` (seção F11)
- Modify: `src/pages/index.astro` (card E3)

- [ ] **Step 1: Adicionar aviso no card E3 do index: "Filtros de equilíbrio são populares — se muitos usam, a vantagem de não dividir prêmio diminui"**
- [ ] **Step 2: Expandir aviso na página como-funciona (F11)**
- [ ] **Step 3: Verificar build e testes**
- [ ] **Step 4: Commit**

### Task 4: Corrigir navegação — adicionar Metodologia no menu (Item 4)

**Files:**
- Modify: `src/layouts/Base.astro` (nav e footer)
- Modify: `src/pages/como-funciona.astro` (adicionar id="metodologia" ou criar página)

- [ ] **Step 1: Adicionar "Metodologia" no menu principal (header) apontando para `/como-funciona`**
- [ ] **Step 2: Adicionar "Metodologia" no footer**
- [ ] **Step 3: Garantir que links `/metodologia#e0` funcionem (anchors em como-funciona)**
- [ ] **Step 4: Verificar build e testes**
- [ ] **Step 5: Commit**

### Task 5: Mover "PWA planejado" para roadmap (Item 5)

**Files:**
- Modify: `src/pages/index.astro` (trust grid)
- Modify: `src/pages/sobre.astro` (trust grid)

- [ ] **Step 1: Remover "PWA planejado" do card Performance no index e sobre**
- [ ] **Step 2: Adicionar seção "Roadmap" na página Sobre com itens futuros**
- [ ] **Step 3: Verificar build e testes**
- [ ] **Step 4: Commit**

### Task 6: Preços com data de referência (Item 6)

**Files:**
- Modify: `src/domain/rules.ts` (adicionar `precoReferenciaData`)
- Modify: `src/pages/index.astro` (hero modality picker e generator)

- [ ] **Step 1: Adicionar campo `precoReferenciaData: '2026-10-23'` em cada modalidade no rules.ts**
- [ ] **Step 2: Exibir data de referência nos preços (tooltip ou texto pequeno)**
- [ ] **Step 3: Verificar build e testes**
- [ ] **Step 4: Commit**

### Task 7: Documentar fonte de dados e fallback (Item 7)

**Files:**
- Modify: `src/pages/dados.astro` (já tem, verificar completude)
- Modify: `src/pages/index.astro` (hero trust bar)

- [ ] **Step 1: Verificar que dados.astro explica: fonte, automação, o que acontece se falhar**
- [ ] **Step 2: Adicionar no hero trust: "Atualização automática diária nos dias de sorteio"**
- [ ] **Step 3: Verificar build e testes**
- [ ] **Step 4: Commit**

### Task 8: Mencionar PIX em privacidade e termos (Item 8)

**Files:**
- Modify: `src/pages/privacidade.astro`
- Modify: `src/pages/termos.astro`

- [ ] **Step 1: Adicionar em privacidade: "Doações PIX voluntárias não coletam dados pessoais"**
- [ ] **Step 2: Adicionar em termos: "Contribuição PIX é voluntária e não concede benefícios"**
- [ ] **Step 3: Verificar build e testes**
- [ ] **Step 4: Commit**

---

## Ordem de Execução

```
Task 1 (stats-hero) → Task 2 (Combinado) → Task 3 (E3 aviso) 
  → Task 4 (navegação) → Task 5 (PWA roadmap) → Task 6 (preços data)
  → Task 7 (dados fonte) → Task 8 (PIX privacidade/termos)
```

Cada task produz entregável testável independentemente (build OK + testes após cada uma). Commit após cada task.

## Rollback

Se qualquer fase quebrar o build ou os testes:
```bash
git checkout main  # volta ao estado anterior
```

## Checklist de Validação Final

- [ ] Build OK — `npm run build` sem erros
- [ ] Testes OK — 139/139 passando
- [ ] Lint OK — `npm run check` sem erros
- [ ] Navegação funcional — todos links internos respondem
- [ ] Stats do Hero renderizam (não "Carregando…")
- [ ] Texto "Combinado" neutro sem "Recomendado"
- [ ] Aviso E3 presente
- [ ] Preços com data de referência
- [ ] PIX mencionado em privacidade e termos