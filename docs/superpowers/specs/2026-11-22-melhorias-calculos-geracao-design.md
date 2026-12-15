# 🎯 Design Doc — Melhorias nos Cálculos de Geração de Jogos

**Data:** 2026-11-22  
**Versão do projeto:** 0.1.0  
**Branch:** main  
**Status:** ✅ Aprovado via conversa ("pode começar")  
**Escopo:** Melhorias nos cálculos de geração de jogos (src/domain/*) — precisão, correção de algoritmos, desempenho

---

## 1. Resumo Executivo

O usuário solicitou uma revisão das funções de geração e cálculo de jogos da loteria. Durante a investigação sistemática (systematic-debugging + code-reviewer), foram identificados problemas críticos nos cálculos:

- **Fisher-Yates incorreto** em `sampling.ts` (sampleNoReplace) — afeta aleatoriedade do E0 puro
- **Heap de Efraimidis-Spirakis suspeito** em `sampling.ts` (sampleWeighted) — pode gerar viés em estratégias ponderadas
- **Perda de precisão** em `stats.ts` (combinacoes usa Number, não BigInt) — C(100,20) excede MAX_SAFE_INTEGER
- **Fator de correção duvidoso** em `stats.ts` (quiQuadrado) — não tem justificativa estatística clara
- **Média de frequência enviesada** em `weights.ts` — calculada apenas sobre dezenas que saíram
- **Norma não unitária** em `patterns.ts` (quantumWalkPesos) — warning visível nos testes
- **BMA lento** em `patterns.ts` (aprenderPesosBMA) — O(n²) com indexOf
- **Limiar arbitrário** em `filters.ts` — 0.1 sem justificativa estatística
- **Placeholder não funciona** em `validation.ts` (sensitivityAnalysis) — mediaAcertos sempre 0

---

## 2. Objetivo

Melhorar a precisão, correção e desempenho dos cálculos de geração de jogos sem alterar a interface pública nem remover funcionalidades existentes.

### ✅ O que muda (apenas cálculos internos)
- Correção do algoritmo Fisher-Yates em `sampling.ts`
- Correção ou simplificação do heap em `sampleWeighted`
- Uso de BigInt (`combCached`) em `stats.ts` para `combinacoes`
- Remoção/revisão do fator de correção em `quiQuadrado`
- Média de frequência sobre todo o universo em `weights.ts`
- Correção da norma quântica em `patterns.ts`
- Otimização do BMA com Map em `patterns.ts`
- Limiar configurável em `filters.ts`
- Implementação real do `sensitivityAnalysis` em `validation.ts`

### ❌ O que NÃO muda
- Interface pública de `generateGames`, `parseRequest`, `Game`, `GameRequest`
- Arquivos de páginas (.astro) — nenhuma mudança de UI
- Testes existentes continuam passando (139/139)
- Funcionalidades: gerar jogos, histórico, exportação, PIX, etc.

---

## 3. Arquivos que Serão Tocados

| Arquivo | Problema | Melhoria |
|---------|----------|----------|
| `src/domain/sampling.ts` | Fisher-Yates incorreto | Reimplementar amostragem sem reposição correta |
| `src/domain/sampling.ts` | sampleWeighted heap | Simplificar para sort completo ou corrigir heap |
| `src/domain/stats.ts` | combinacoes com Number | Usar combCached (BigInt) |
| `src/domain/stats.ts` | quiQuadrado fator | Remover/revisar fator de correção |
| `src/domain/weights.ts` | Média enviesada | Média sobre todo o universo |
| `src/domain/patterns.ts` | quantumWalk norma não unitária | Corrigir evolução quântica |
| `src/domain/patterns.ts` | BMA lento (indexOf) | Usar Map para lookup |
| `src/domain/filters.ts` | Limiar 0.1 arbitrário | Tornar configurável |
| `src/domain/validation.ts` | sensitivityAnalysis placeholder | Implementar cálculo real |
| `src/domain/generate.ts` | Seed não registrado | Manter seed no meta |

---

## 4. Proposta de Implementação por Fase

### Fase 1: Correções Críticas (~7h)
- Task 1.1: Corrigir Fisher-Yates em `sampling.ts`
- Task 1.2: Corrigir/simplificar `sampleWeighted` em `sampling.ts`
- Task 1.3: Usar BigInt em `stats.ts` `combinacoes`
- Task 1.4: Remover fator de correção em `stats.ts` `quiQuadrado`

### Fase 2: Melhorias de Precisão (~6h)
- Task 2.1: Média de frequência sobre todo o universo em `weights.ts`
- Task 2.2: Corrigir norma quântica em `patterns.ts` `quantumWalkPesos`
- Task 2.3: Otimizar BMA com Map em `patterns.ts`
- Task 2.4: Limiar configurável em `filters.ts`

### Fase 3: Melhorias Funcionais (~3h)
- Task 3.1: Implementar `sensitivityAnalysis` real em `validation.ts`
- Task 3.2: Registrar seed no meta de `generate.ts`

**Total estimado: ~15-16h**

---

## 5. Checklist de Validação (Pré-entrega)

- [ ] Build OK (`npm run build` → 15 páginas)
- [ ] Testes OK (139/139 passando)
- [ ] Lint OK (`npm run check` → 0 erros)
- [ ] Nenhuma função pública alterada
- [ ] Nenhuma funcionalidade removida
- [ ] Testes existentes continuam passando sem modificação

---

**Nada será implementado até aprovação.** O usuário disse "pode começar", o que será interpretado como aprovação para iniciar a implementação fase por fase, com build + testes + lint após cada tarefa.