# Validação de Dados — Projeto Loteria

Documenta as validações aplicadas aos dados de loteria, do loader ao motor de geração.

## Regras por modalidade

| Modalidade | Mínimo | Máximo | Sorteadas |
|------------|--------|--------|-----------|
| Mega-Sena | 1 | 60 | 6 |
| Lotofácil | 1 | 25 | 15 |
| Quina | 1 | 80 | 5 |
| Lotomania | 0 | 99 | 20 |

## Validação no loader (src/ui/load-data.ts)

A função `validateConcurso` valida para cada concurso:

1. **Concurso:** inteiro positivo
2. **Data:** formato ISO YYYY-MM-DD válido
3. **Quantidade de dezenas:** exatamente `rule.drawSize`
4. **Inteiros:** cada dezena é um número inteiro
5. **Faixa (AUD-05):** cada dezena está em `[rule.min, rule.max]`
6. **Ordenação:** dezenas em ordem crescente
7. **Duplicatas:** nenhuma dezena repetida dentro do concurso

Validações adicionais no `loadData`:

8. **JSON não nulo:** resposta JSON deve ser um objeto (AUD-05)
9. **Schema version:** `schemaVersion === 1` obrigatório
10. **Concursos:** array não vazio
11. **Sequência de concursos:** números contíguos sem lacunas
12. **Sem duplicatas de concurso:** usa `Set.has` (AUD-09, corrigido de `in` para `has`)
13. **Cronologia de datas:** datas decrescentes são rejeitadas como erro (AUD-09, antes era apenas `console.warn`)

## Validação no motor de geração (src/domain/generate-modules/index.ts)

A função `validarHistorico` valida:

1. Cada sorteio é um array
2. Cada sorteio tem o tamanho esperado de dezenas
3. Cada dezena é inteira e está dentro do universo da modalidade
4. Não há dezenas duplicadas dentro de um sorteio

## Validação unificada (AUD-06)

O histórico principal (`request.historico`) e o legado (`opcoes.concursos`) agora passam pela mesma validação, uma única vez, após resolver a fonte:

```
Precedência:
1. request.historico (inclusive array vazio explicitamente fornecido)
2. opcoes.concursos legado (somente quando request.historico é undefined)
3. Nenhum histórico quando ambas estão ausentes
```

## Validação no ETL (etl/check.ts)

O script `npm run data:check` valida:

1. Numeração contígua de concursos sem duplicatas
2. Datas crescentes (ordem cronológica)
3. Quantidade e faixa de dezenas por modalidade
4. Dezenas sem repetição dentro do concurso
5. Dados desatualizados (último concurso muito antigo vs calendário)
6. Comparação do último concurso com 2ª fonte (API CAIXA)
7. F13: sanidade da média da soma das dezenas

## Pipeline de atualização (AUD-08)

1. Download CSVs da fonte oficial (via LotoAgora, derivado da CAIXA)
2. Import CSV → JSON (etl/import.ts) com validação via `validarHistorico`
3. Geração de JSON com schemaVersion, source, updatedAt, ultimoConcurso, ultimaData
4. Validação com `npm run data:check`
5. Deploy publica os novos dados

**Critério de aceite:** O pipeline deve falhar sem corromper o histórico quando a origem for inválida. Não implementar fallback silencioso para dados fictícios.

## Estrutura do JSON de saída

```json
{
  "schemaVersion": 1,
  "modalidade": "mega-sena",
  "concursos": [
    { "concurso": 1, "data": "1996-03-11", "dezenas": [4, 5, 30, 33, 41, 52], "acumulado": true }
  ],
  "source": "LotoAgora (derivado da CAIXA)",
  "updatedAt": "2026-12-21T02:28:34.871Z",
  "ultimoConcurso": 3099,
  "ultimaData": "2026-12-15"
}
```

## Comandos de validação

```bash
npm run data:check    # Valida JSONs em public/data/
npm run data:import   # Importa CSV → JSON
npm run data:download # Baixa CSVs atualizados
npm run test:unit     # Testes unitários (vitest)
npm run build         # Build estático (Astro)
npx astro check       # Verificação de tipos (Astro/TypeScript)
```
