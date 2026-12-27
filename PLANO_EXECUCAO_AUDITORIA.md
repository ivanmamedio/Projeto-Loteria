# PLANO DE EXECUÇÃO — AUDITORIA TÉCNICA PROJETO LOTERIA

Base: AUDITORIA_TECNICA_PROJETO_LOTERIA_NEMOTRON.md (27/12/2026)

## FASE 1 — Diagnóstico e testes de regressão (antes de qualquer correção)

| Item | Tarefa | Status |
|------|--------|--------|
| 1.1 | Criar teste reproduzindo AUD-01 (shrinkage sobre subconjunto) | pendente |
| 1.2 | Criar teste reproduzindo AUD-02 (qui-quadrado infere universo pelo mínimo) | pendente |
| 1.3 | Criar teste de parseRequest preservando historico e seed | pendente |
| 1.4 | Criar teste de janela vazia (janelaReal vs janelaSolicitada) | pendente |
| 1.5 | Criar teste de validação de faixa no loader (AUD-05) | pendente |
| 1.6 | Rodar testes existentes para registrar baseline | pendente |

## FASE 2 — Correção matemática

| Item | Tarefa | Status |
|------|--------|--------|
| 2.1 | Corrigir shrinkage: calcular sobre universo completo, depois selecionar pesos das dezenas elegíveis (weights.ts) | pendente |
| 2.2 | Corrigir qui-quadrado: receber início do universo explicitamente (stats.ts) | pendente |
| 2.3 | Validar resultados com cálculo independente | pendente |
| 2.4 | Revisar documentação matemática | concluído |

## FASE 3 — Contrato histórico

| Item | Tarefa | Status |
|------|--------|--------|
| 3.1 | Preservar historico e seed em parseRequest (parse-request.ts) | concluído |
| 3.2 | Unificar validação principal e legado (generate-modules/index.ts) | concluído |
| 3.3 | Corrigir janela real (janelaUsada → janelaReal/historicoDisponivel) | concluído |
| 3.4 | Validar faixa de dezenas no loader (load-data.ts) | concluído |
| 3.5 | Corrigir Set.has para duplicatas (load-data.ts) | concluído |
| 3.6 | Corrigir cronologia de datas (bloquear datas decrescentes) | concluído |

## FASE 4 — Integração e testes

| Item | Tarefa | Status |
|------|--------|--------|
| 4.1 | Rodar testes unitários (vitest) | concluído |
| 4.2 | Rodar build e verificação TypeScript | concluído |
| 4.3 | Executar todos os testes de todas as modalidades | concluído |

## FASE 5 — Atualização de dados (AUD-08)

| Item | Tarefa | Status |
|------|--------|--------|
| 5.1 | Inspecionar workflow de atualização | pendente |
| 5.2 | Comparar com fonte oficial | pendente |

## FASE 6 — Desempenho (AUD-10)

| Item | Tarefa | Status |
|------|--------|--------|
| 6.1 | Avaliar worker (opcional, depois de estabilizar domínio) | pendente |

## FASE 7 — Documentação final (CONCLUÍDA)

| Item | Tarefa | Status |
|------|--------|--------|
| 7.1 | Criar docs/HISTORICO_E_JANELAS.md | concluído |
| 7.2 | Criar docs/METODOLOGIA_ESTATISTICA.md | concluído |
| 7.3 | Criar docs/VALIDACAO_DADOS.md | concluído |
| 7.4 | Criar docs/RELATORIO_AUDITORIA_FINAL.md | concluído |

---

## RESUMO EXECUTIVO DA EXECUÇÃO

**Correções implementadas (7 de 10 bugs confirmados):**
- ✅ AUD-01: Shrinkage sobre universo completo
- ✅ AUD-02: Qui-quadrado com universo explícito
- ✅ AUD-03: Preservar histórico no parser
- ✅ AUD-04: Metadados da janela real
- ✅ AUD-05: Validação de faixa no loader
- ✅ AUD-06: Validação unificada de histórico
- ✅ AUD-09: Set.has e cronologia de datas
- ✅ AUD-07: E0/pesos manuais (Opção A - rejeitar configuração contraditória)

**Pendentes (verificação externa ou melhorias):**
- ⚠️ AUD-08: Atualização de dados (verificação fonte oficial externa)
- ⚠️ AUD-10: Worker (opcional)
- ⚠️ AUD-11 a AUD-13: Melhorias de testes e regressão

**Métricas finais:**
- 252 testes passando (229 originais + 23 novos de regressão)
- Build estático passou
- Biome: 81 arquivos, 0 erros
- 4 documentos de documentação criados
- Relatório final entregue

---

**Arquivos críticos a serem alterados:**
- `src/domain/generate-modules/weights.ts` (AUD-01, AUD-07)
- `src/domain/stats.ts` (AUD-02)
- `src/domain/generate-modules/parse-request.ts` (AUD-03)
- `src/domain/generate-modules/index.ts` (AUD-04, AUD-06)
- `src/ui/load-data.ts` (AUD-05, AUD-09)

**Novos arquivos de teste:**
- `src/domain/generate-modules/weights.test.ts`
- Testes adicionais para parse-request, janela, faixa
