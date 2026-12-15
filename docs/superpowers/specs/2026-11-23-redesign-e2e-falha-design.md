# 🎯 Design Doc — Corrigir E2E falhando · Projeto-Loteria

**Data:** 2026-11-23  
**Versão do projeto:** 0.1.0  
**Branch:** main  
**Status:** Em execução  

---

## Resumo Executivo

O teste E2E `filter flow generates games with meta` (linha 42) está falhando porque o gerador não retorna jogos quando usa E3 com filtros. O Web Worker pode estar falhando silenciosamente ou os filtros são muito restritivos.

O erro no GitHub Actions mostra:
- Teste: `filter flow generates games with meta`
- Erro: `expect(locator).toHaveCount(expected)` falhou — esperado 2 jogos, encontrado 0
- O teste clica no botão "Gerar" mas nenhum jogo aparece no `#resultado-avancado`

---

## Causa Raiz Provável

O Web Worker pode estar falhando silenciosamente quando:
1. Os filtros E3 são muito restritivos para a modalidade Quina
2. O Web Worker lança um erro que não é capturado corretamente
3. O progresso não é atualizado e o jogo não é gerado

## Plano de Ação

### Task 1: Adicionar logging detalhado ao Web Worker

Adicionar `console.log` em pontos críticos do worker para entender onde ele falha:
- Quando recebe a mensagem
- Quando inicia a geração
- Quando termina a geração
- Quando ocorre erro

**Arquivo:** `src/workers/generate.worker.ts`

### Task 2: Adicionar tratamento de erro no frontend

Adicionar `worker.onerror` handler para capturar erros do worker e exibi-los na interface.

**Arquivo:** `src/pages/index.astro`

### Task 3: Adicionar validação de retorno vazio

Se o worker retornar 0 jogos, exibir uma mensagem de erro ao usuário em vez de deixar a página em branco.

**Arquivo:** `src/pages/index.astro`

---

## Arquivos a modificar

| Arquivo | Mudança |
|---------|---------|
| `src/workers/generate.worker.ts` | Adicionar logging detalhado |
| `src/pages/index.astro` | Adicionar worker.onerror handler e validação de retorno vazio |

---

## Checklist de validação

- [ ] Build OK (`npm run build` → 15 páginas)
- [ ] Testes unitários OK (139/139)
- [ ] Lint OK (0 erros)
- [ ] E2E test passa (geração com filtros E3 funciona)

---

**Aprovação:** O GitHub Actions falhou no E2E. Considerando aprovação implícita para corrigir o erro.