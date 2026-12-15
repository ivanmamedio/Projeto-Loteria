# 🎯 Design Doc — Corrigir E2E Falha Geração · Projeto-Loteria

**Data:** 2026-11-23  
**Versão do projeto:** 0.1.0  
**Branch:** main  
**Status:** Em execução  

---

## Objetivo

Corrigir o teste E2E `filter flow generates games with meta` que falha porque o gerador não retorna jogos quando usa E3 com filtros.

## Análise do Problema

O teste E2E faz:
1. Seleciona Mega-Sena
2. Seleciona estratégia E3 (Filtros de equilíbrio)
3. Marca checkbox "Filtros"
4. Clica em "Gerar"
5. Espera 2 jogos no `#resultado-avancado`

O problema: nenhum jogo aparece. O Web Worker pode estar falhando silenciosamente, ou os filtros são muito restritivos para a Mega-Sena.

## Causas Possíveis

1. **Web Worker falha silenciosamente**: O worker pode lançar um erro que não é capturado
2. **Filtros muito restritivos**: E3 com filtros pode rejeitar todos os jogos
3. **Problema de serialização**: O objeto `opcoes` pode não estar sendo passado corretamente para o worker
4. **Problema de seed**: O RNG pode estar gerando valores que não passam nos filtros

## Plano de Ação

### Task 1: Adicionar logging detalhado ao Web Worker

Adicionar `console.log` em pontos críticos para entender onde falha.

### Task 2: Adicionar tratamento de erro no frontend

Já foi feito na iteração anterior, mas precisa verificar se está funcionando.

### Task 3: Testar o gerador diretamente

Verificar se o problema está na lógica de geração ou no worker.

---

## Arquivos a modificar

| Arquivo | Mudança |
|---------|---------|
| `src/workers/generate.worker.ts` | Adicionar logging detalhado |
| `src/pages/index.astro` | Adicionar tratamento de erro mais detalhado |

---

## Checklist de validação

- [ ] Build OK
- [ ] Testes unitários OK
- [ ] Lint OK
- [ ] E2E passa

---

**Nota:** O usuário já autorizou continuar com as correções.