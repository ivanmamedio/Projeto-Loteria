# Histórico e Janelas — Projeto Loteria

Documenta como o histórico de concursos é carregado, recortado por janela e utilizado pelo motor de geração de jogos.

## Visão geral

O fluxo principal de geração efetivamente carrega e encaminha o histórico para o motor. O motor seleciona os últimos N concursos usando a função `ultimosN`. Não existe evidência de que a ferramenta ignore o histórico.

## Caminho dos dados

1. A interface identifica a modalidade selecionada.
2. Constrói a URL: `${base}data/${mod}.json`
3. Chama `loadData(dataUrl, mod)`.
4. Extrai as dezenas de cada concurso: `concursos.map((c) => c.dezenas)`.
5. Encaminha o histórico para `generate()`.
6. Encaminha a janela solicitada pelo usuário.
7. O motor valida o histórico e aplica `ultimosN(concursos, janelaFinal)`.
8. O array windowed é passado para cálculo de pesos e filtros.

## Arquivos envolvidos

- `src/pages/index.astro`
- `src/ui/index-script.ts`
- `src/ui/load-data.ts`
- `src/domain/generate.ts`
- `src/domain/generate-modules/index.ts`
- `src/domain/generate-modules/weights.ts`
- `src/domain/stats.ts`

## Função ultimosN

```ts
export function ultimosN<T>(registros: T[], n: number): T[] {
  if (n <= 0) return [];
  return registros.slice(Math.max(0, registros.length - n));
}
```

Correta para histórico ordenado do concurso mais antigo para o mais recente.

Exemplo: `ultimosN([1, 2, 3, 4, 5, 6], 3)` → `[4, 5, 6]`

## Janela solicitada vs janela real

| Campo | Significado |
|-------|-------------|
| `janelaSolicitada` | O que o usuário pediu (default 100) |
| `janelaReal` | Quantos concursos efetivamente foram usados (`min(solicitada, disponível)`) |
| `historicoDisponivel` | `true` se `janelaReal > 0` |

Se o histórico estiver vazio, `janelaReal = 0` e `historicoDisponível = false`. Nunca afirmar que foram usados N concursos quando zero foram utilizados.

## Estratégias e uso do histórico

| Estratégia | Histórico necessário? | Uso |
|------------|----------------------|-----|
| E0 (uniforme) | Não | Pesos iguais, ignora histórico |
| E1 (frequência) | Sim | Frequências da janela efetiva |
| E2 (atraso) | Sim | Atrasos da janela efetiva |
| E3 (filtros) | Depende | Conforme implementação do filtro |
| E4 (diversificação) | Não necessariamente | Diversidade entre jogos gerados |

## Aviso permanente

> O histórico é utilizado para organização e análise descritiva dos jogos. Resultados anteriores não garantem resultados futuros. Em um sorteio justo, combinações válidas possuem as probabilidades estabelecidas pelas regras oficiais.

## Alterações da auditoria (AUD-04)

- Corrigido metadata de janela vazia: antes informava a janela solicitada mesmo quando o histórico estava vazio; agora informa `janelaReal = 0` e `historicoDisponivel = false`.
- O histórico legado (`opcoes.concursos`) agora passa pela mesma validação do histórico principal (AUD-06).
- Precedência de fontes: `request.historico` > `opcoes.concursos` (apenas quando `request.historico` é `undefined`) > nenhum histórico.
