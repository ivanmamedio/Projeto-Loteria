# AUDITORIA TÉCNICA E PLANO DE CORREÇÕES — PROJETO LOTERIA

Data da auditoria: 27/12/2026
Projeto: Projeto-Loteria
Base: arquivo Projeto-Loteria.zip fornecido pelo proprietário.
Stack identificada: Astro, TypeScript, Vitest, Playwright.
Objetivo: garantir correção matemática, integridade histórica, rastreabilidade e funcionamento da ferramenta avançada.

> Este documento é um plano de correção baseado em inspeção estática do código. Os defeitos apontados como confirmados foram identificados diretamente no código. Testes dinâmicos, CI, navegador e comparação com a fonte oficial devem ser executados antes de considerar a implementação validada. Não inventar resultados de testes.

---

# 1. PROMPT MESTRE PARA O NEMOTRON

Você atuará como engenheiro de software sênior, especialista em TypeScript, estatística, análise numérica, engenharia de dados e testes de software.

Leia integralmente este documento e inspecione os arquivos correspondentes no repositório antes de modificar qualquer código.

## Objetivo obrigatório

Garantir que:
- O histórico da modalidade selecionada seja carregado corretamente.
- A janela solicitada pelo usuário corresponda aos últimos N concursos disponíveis.
- As frequências, atrasos e demais estatísticas sejam calculados exclusivamente sobre a janela efetiva.
- O gerador utilize o histórico nas estratégias configuradas para utilizar histórico.
- Estratégias uniformes sejam identificadas corretamente e não sejam apresentadas como históricas.
- Os cálculos probabilísticos e estatísticos tenham implementação matematicamente correta.
- O usuário consiga verificar qual intervalo histórico foi utilizado.
- Os dados sejam validados antes de serem utilizados.
- Os resultados sejam reproduzíveis com seed fixa.

## Restrições

1. Não remover funcionalidades existentes sem justificativa.
2. Não alterar identidade visual desnecessariamente.
3. Não afirmar que frequência, atraso, padrões ou filtros aumentam a probabilidade de premiação.
4. Não substituir o histórico real por dados simulados silenciosamente.
5. Não usar Math.random() no domínio.
6. Não introduzir dependências desnecessárias.
7. Não criar abstrações excessivas.
8. Não confiar em arquivos dist/, coverage/ ou resultados de testes antigos como prova do código atual.
9. Preservar suporte às quatro modalidades existentes.
10. Não fazer deploy automático.
11. Não modificar arquivos CSV oficiais sem rastreabilidade.
12. Diferenciar bug confirmado de hipótese e melhoria.
13. Não alterar a fórmula estatística apenas para satisfazer um teste existente; validar contra referência matemática independente.
14. Não executar comandos destrutivos sobre o repositório original.
15. Ao terminar, apresentar arquivos alterados, justificativa, testes executados, resultados reais e limitações.

---

# 2. RESUMO EXECUTIVO

## Resultado da inspeção

O fluxo principal de geração da interface efetivamente encaminha o histórico para generateGames. O motor seleciona os últimos N concursos usando ultimosN. Portanto, não existe evidência de que a ferramenta principal esteja simplesmente ignorando o histórico.

Entretanto, existem problemas reais na implementação e na rastreabilidade.

| ID | Prioridade | Situação | Assunto |
|---|---|---|---|
| AUD-01 | P0 | Confirmado | Shrinkage calculado sobre subconjunto de dezenas com média teórica do universo completo |
| AUD-02 | P0 | Confirmado | Qui-quadrado infere origem do universo pelo menor valor observado |
| AUD-03 | P1 | Confirmado | parseRequest descarta historico e seed |
| AUD-04 | P1 | Confirmado | Metadados da janela vazia informam quantidade não utilizada |
| AUD-05 | P1 | Confirmado | Validação da faixa das dezenas incompleta no loader |
| AUD-06 | P1 | Confirmado | Fallback legado não passa pela mesma validação do histórico principal |
| AUD-07 | P1 | Confirmado | Estratégia E0/pesos manuais pode ignorar intenção uniforme |
| AUD-08 | P1 | Confirmado | Dados empacotados não demonstram atualização até a data da auditoria |
| AUD-09 | P1 | Confirmado | Validação de cronologia de datas apenas avisa |
| AUD-10 | P2 | Confirmado | Worker existente não é utilizado pela interface principal |
| AUD-11 | P2 | Melhoria | Testes de integração e metamórficos da janela |
| AUD-12 | P2 | Melhoria | Metadados históricos completos e observáveis |
| AUD-13 | P2 | Melhoria | Comparação estatística independente e testes de regressão |
| AUD-14 | P2 | Melhoria | Documentação pública das fórmulas e dos limites |

P0: corrigir antes de considerar o motor estatístico validado.
P1: corrigir antes de publicar versão declarada como validada.
P2: fortalecer manutenção, observabilidade e confiabilidade.

---

# 3. RASTREAMENTO DO HISTÓRICO — COMO O SISTEMA FUNCIONA ATUALMENTE

## 3.1. Caminho real dos dados

Arquivo: src/ui/index-script.ts

1. A interface identifica a modalidade selecionada.
2. Constrói a URL:
   `${base}data/${mod}.json`
3. Chama loadData(dataUrl, mod).
4. Extrai as dezenas de cada concurso:
   `loadResult.data.concursos.map((c) => c.dezenas)`
5. Encaminha o histórico para generate():
   `historico: concursos`
6. Encaminha a janela:
   `janela: Math.max(1, Number(janela.value) || 100)`
7. A função generate() constrói uma request contendo historico.
8. Chama:
   `generateGames(request, quantidade, seed, onProgress)`
9. O motor valida o histórico e aplica:
   `ultimosN(concursos, janelaFinal)`
10. O array windowed é passado para a execução do motor, cálculo de pesos e filtros.

Arquivos envolvidos:
- src/pages/index.astro
- src/ui/index-script.ts
- src/ui/load-data.ts
- src/domain/generate.ts
- src/domain/generate-modules/index.ts
- src/domain/generate-modules/weights.ts
- src/domain/stats.ts

## 3.2. Janela de concursos

Arquivo: src/domain/stats.ts

```ts
export function ultimosN<T>(registros: T[], n: number): T[] {
  if (n <= 0) return [];
  return registros.slice(Math.max(0, registros.length - n));
}
```

Esta implementação está correta para histórico ordenado do concurso mais antigo para o mais recente.

Exemplo:

```ts
ultimosN([1, 2, 3, 4, 5, 6], 3)
// [4, 5, 6]
```

Arquivo: src/domain/generate-modules/index.ts, aproximadamente linhas 404–418.

```ts
const janelaReq = (() => {
  const v = opt(opcoesOriginais, 'janela', 'window', 'N', 'janelaConcursos');
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return Math.floor(v);
  if (typeof v === 'string') {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) return Math.floor(n);
  }
  return 100;
})();

const concursos = historicoParaMotor ?? extractConcursos(opcoesOriginais);
const janelaFinal = janelaReq;
const windowed = concursos ? ultimosN(concursos, janelaFinal) : [];
const janelaUsada = windowed.length > 0 ? windowed.length : janelaFinal;
```

Conclusão:
- O recorte dos últimos N registros existe.
- O histórico principal é encaminhado.
- A janela efetiva não deve ser confundida com a solicitada.
- A expressão que define janelaUsada precisa ser corrigida para histórico vazio.

---

# 4. AUD-01 — CORRIGIR SHRINKAGE SOBRE SUBCONJUNTO DE DEZENAS

Prioridade: P0.
Status: bug matemático confirmado.

Arquivo:
src/domain/generate-modules/weights.ts

Linhas aproximadas:
33–47 e 61–65.

## Problema

A função aplicarShrinkage recebe frequências de dezenas, tamanho do universo, quantidade de concursos e quantidade de dezenas sorteadas.

Ela calcula:

```ts
const mu = (totalConcursos * dezenasPorSorteio) / universo;
const df = universo - 1;
let chi2 = 0;
for (const fi of f) {
  const diff = fi - mu;
  chi2 += (diff * diff) / mu;
}
const lambda = Math.max(0, 1 - df / chi2);
```

Entretanto, a chamada recebe:

```ts
const freqArr = dezenasValidas.map((d) => freqRec[d] ?? 0);
```

`dezenasValidas` pode representar somente o conjunto marcado pelo usuário, enquanto mu e df continuam sendo calculados para todo o universo da modalidade.

Isso mistura dois espaços amostrais diferentes.

### Exemplo reproduzível

Mega-Sena:
- Universo U = 60.
- Dezenas sorteadas k = 6.
- Janela T = 100.
- Média teórica por dezena = 100 × 6 / 60 = 10.

Imagine que o usuário marcou somente 12 dezenas e que cada uma apareceu exatamente 5 vezes na janela.

Vetor passado ao shrinkage:
[5,5,5,5,5,5,5,5,5,5,5,5]

Qui-quadrado calculado pela implementação:
12 × (5 − 10)² / 10 = 30.

O código compara 30 com df = 59, embora as outras 48 dezenas não tenham sido incluídas no vetor.

Agora considere que cada uma das 12 dezenas tenha aparecido 20 vezes:
12 × (20 − 10)² / 10 = 120.

Lambda atual:
1 − 59 / 120 = 0,508333...

O resultado muda dependendo de quais dezenas foram omitidas da análise. O cálculo não representa a estatística global de uniformidade que o comentário descreve.

## Correção recomendada

Calcular a estatística e o shrinkage no universo completo, depois selecionar os pesos das dezenas elegíveis.

```ts
function universoCompleto(modalidade: ModalidadeRegras): number[] {
  const inicio = modalidade.id === 'lotomania' ? 0 : 1;
  return Array.from(
    { length: modalidade.universo },
    (_, i) => inicio + i,
  );
}
```

Dentro de calculateWeights:

```ts
const universo = universoCompleto(modalidade);
const freqGlobal = frequenciaDezenas(windowed);
const freqGlobalArr = universo.map(d => freqGlobal[d] ?? 0);

const freqAjustadaGlobal =
  windowed.length > 0
    ? aplicarShrinkage(
        freqGlobalArr,
        modalidade.universo,
        windowed.length,
        modalidade.dezenasSorteadas,
      )
    : freqGlobalArr;

const frequenciasPorDezena = new Map(
  universo.map((d, i) => [d, freqAjustadaGlobal[i] ?? 0]),
);

const freqParaPesos = dezenasValidas.map(
  d => frequenciasPorDezena.get(d) ?? 0,
);
```

Atenção: preservar comportamento de overrides explícitos, mas documentar e testar separadamente. Não misturar frequências artificiais com o histórico sem uma opção explicitamente nomeada.

## Proteção numérica

```ts
export function aplicarShrinkage(
  f: readonly number[],
  universo: number,
  totalConcursos: number,
  dezenasPorSorteio: number,
): number[] {
  if (universo < 2 || totalConcursos <= 0) return [...f];

  const mu = totalConcursos * dezenasPorSorteio / universo;
  if (!(mu > 0)) return [...f];

  const df = universo - 1;
  const chi2 = f.reduce((soma, fi) => soma + (fi - mu) ** 2 / mu, 0);

  const lambda = chi2 > 0
    ? Math.max(0, Math.min(1, 1 - df / chi2))
    : 0;

  return f.map(fi => mu + lambda * (fi - mu));
}
```

A proteção contra divisão por zero é melhoria defensiva. O defeito principal é a incompatibilidade entre vetor de frequências e universo estatístico.

## Testes obrigatórios

Criar:
src/domain/generate-modules/weights.test.ts

Casos:
1. Universo completo com frequências iguais: resultado uniforme.
2. Subconjunto de dezenas marcadas: shrinkage global igual ao calculado com universo completo.
3. Mesmo histórico e mesma dezena devem produzir o mesmo peso bruto independentemente do pool selecionado, quando demais opções são iguais.
4. Frequências zero não produzem NaN.
5. Lotomania inclui dezenas 00 e 99.
6. Frequência global de uma janela T soma T × k.
7. Seed fixa e mesmas entradas reproduzem pesos e jogos.
8. Alterar concursos fora da janela não altera os pesos.
9. Alterar concursos dentro da janela pode alterar os pesos, mas não obrigatoriamente altera os jogos.
10. Comparar resultado com cálculo independente em Python ou fórmula manual.

## Critério de aceite

Nenhuma estatística definida sobre o universo completo pode ser calculada sobre apenas as dezenas selecionadas sem ajustar formalmente seu modelo.

---

# 5. AUD-02 — QUI-QUADRADO NÃO DEVE INFERIR UNIVERSO PELO MÍNIMO OBSERVADO

Prioridade: P0.
Status: bug confirmado.

Arquivo:
src/domain/stats.ts

Função:
quiQuadrado(registros, universo)

Trecho atual:

```ts
let minObs = Number.POSITIVE_INFINITY;
for (const sorteio of registros) {
  for (const d of sorteio) {
    if (d < minObs) minObs = d;
  }
}
const zeroBased = minObs === 0;
const offset = zeroBased ? 0 : 1;
```

## Problema

A origem do universo não pode ser inferida a partir da amostra observada.

Na Lotomania, o universo é 00–99. Se uma janela curta não contém a dezena 00, minObs não será zero. O código assume universo 1–100, deslocando as contagens e excluindo implicitamente a dezena 00 do modelo.

Isso também ocorre com qualquer histórico incompleto ou subconjunto que não contenha o menor elemento legal.

## Correção

Receber explicitamente o início do universo ou a lista completa de dezenas.

Opção recomendada:

```ts
export function quiQuadrado(
  registros: number[][],
  universo: number,
  inicioUniverso = 1,
): { chi2: number; graus: number; pValor: number } {
  const contagens = new Array<number>(universo).fill(0);

  for (const sorteio of registros) {
    for (const d of sorteio) {
      const indice = d - inicioUniverso;
      if (indice < 0 || indice >= universo) {
        throw new Error(`Dezena fora do universo: ${d}`);
      }
      contagens[indice]++;
    }
  }

  // preservar restante da fórmula validada
}
```

Melhor ainda: utilizar objeto de regras da modalidade e eliminar ambiguidade:

```ts
quiQuadrado(registros, modalidade.universo,
  modalidade.id === 'lotomania' ? 0 : 1)
```

Atualizar todos os chamadores e testes.

## Validação matemática da correção de população finita

O código atual aplica:

```ts
const fatorCorrecao = (universo - 1) / (universo - k);
const chi2 = chi2Bruto * fatorCorrecao;
```

Sob sorteios independentes e uniformes sem reposição dentro de cada concurso, esta normalização ajusta a esperança do Pearson bruto de U-k para U-1. A fórmula é coerente com a estrutura de covariância das contagens.

Não remover automaticamente.

Entretanto:
- O p-valor obtido pela gama incompleta é uma aproximação qui-quadrado assintótica.
- Não chamar de p-valor exato para os dados discretos.
- Para janelas pequenas, implementar ou comparar com Monte Carlo sob o modelo nulo.
- Garantir k < U.
- Não retornar p=1 silenciosamente para entrada inválida.

## Testes obrigatórios

1. Lotomania sem 00 na amostra.
2. Lotomania com 00 e 99.
3. Histórico contendo somente dezenas altas.
4. Universo explícito 0-based e 1-based.
5. Dezena fora do universo lança erro.
6. Histórico com tamanho inconsistente lança erro ou é rejeitado antes.
7. Comparação com scipy.stats.chi2.sf para valores de referência da distribuição qui-quadrado.
8. Comparação Monte Carlo para sorteios sem reposição.
9. Verificar p-valor finito no intervalo [0,1].
10. Verificar caso chi2=0.

---

# 6. AUD-03 — parseRequest DESCARTA HISTÓRICO E SEED

Prioridade: P1.
Status: confirmado.

Arquivo:
src/domain/generate-modules/parse-request.ts

O objeto retornado contém:
- modalidade
- dezenasMarcadas
- quantidade
- tamanhoAposta
- opcoes

Mas não preserva:
- historico
- seed

A interface atual não chama parseRequest no caminho principal, portanto este defeito não prova que a interface esteja ignorando o histórico. Entretanto, qualquer consumidor que utilize parseRequest antes de generateGames perderá os dados.

## Correção

Inspecionar src/domain/types.ts e estabelecer contrato único para GameRequest.

```ts
const historico = obj.historico;

if (historico !== undefined) {
  if (!Array.isArray(historico)) {
    throw new Error('Histórico deve ser um array de concursos.');
  }

  const validacao = validarHistorico(
    historico as number[][],
    modalidadeId,
  );

  if (!validacao.valido) {
    throw new Error(validacao.erro);
  }
}

return {
  modalidade: modalidadeId,
  dezenasMarcadas: dezenas,
  ...(quantidade !== undefined ? { quantidade } : {}),
  ...(tamanhoAposta !== undefined ? { tamanhoAposta } : {}),
  ...(opcoes !== undefined ? { opcoes } : {}),
  ...(historico !== undefined
    ? { historico: historico as number[][] }
    : {}),
};
```

Sobre seed:
- Confirmar se pertence à request ou ao argumento separado do gerador.
- Não duplicar fonte de verdade.
- Se for argumento separado, criar função explícita de parsing do payload externo.
- Se estiver na request, preservar e validar inteiro finito dentro da faixa aceita pelo PRNG.

## Testes

```ts
it('preserva historico válido', () => {
  const historico = [
    [1, 2, 3, 4, 5, 6],
    [7, 8, 9, 10, 11, 12],
  ];

  const req = parseRequest({
    modalidade: 'mega-sena',
    dezenasMarcadas: Array.from({length: 60}, (_, i) => i + 1),
    opcoes: { estrategia: 'E1', janela: 1 },
    historico,
  });

  expect(req.historico).toEqual(historico);
});
```

Testar histórico inválido, duplicatas, dezenas fora da faixa, arrays incompletos e payload sem histórico.

---

# 7. AUD-04 — METADADOS DA JANELA VAZIA

Prioridade: P1.
Status: confirmado.

Arquivo:
src/domain/generate-modules/index.ts

Código:

```ts
const janelaUsada =
  windowed.length > 0 ? windowed.length : janelaFinal;
```

Se o usuário solicitar 100 concursos e o histórico estiver vazio, a metadata informa 100 como janela usada, embora nenhum concurso tenha sido utilizado.

## Correção

```ts
const janelaSolicitada = janelaReq;
const janelaReal = windowed.length;
const historicoDisponivel = janelaReal > 0;
```

Metadata:

```ts
const metaBase = {
  // demais campos
  janela: janelaReal,
  janelaSolicitada,
  janelaReal,
  historicoDisponivel,
};
```

Interface:

```ts
if (!resultado.meta.historicoDisponivel) {
  metaText = 'Nenhum concurso histórico utilizado.';
} else {
  metaText =
    `Janela solicitada: ${resultado.meta.janelaSolicitada} · ` +
    `Janela utilizada: ${resultado.meta.janelaReal} concursos`;
}
```

Se a estratégia selecionada exigir histórico e ele estiver ausente, escolher comportamento explícito:
- Preferencial: bloquear geração histórica e mostrar mensagem.
- Alternativa: permitir modo uniforme somente após confirmação e exibir aviso persistente.

Nunca afirmar que foram usados 100 concursos quando foram usados zero.

## Testes

- Solicitado 100, disponível 0 → real 0.
- Solicitado 100, disponível 50 → real 50.
- Solicitado 10, disponível 50 → real 10.
- Solicitado 1, disponível 50 → real 1.
- Solicitado 50, disponível 50 → real 50.

---

# 8. AUD-05 — VALIDAÇÃO INCOMPLETA DA FAIXA DAS DEZENAS NO LOADER

Prioridade: P1.
Status: confirmado.

Arquivo:
src/ui/load-data.ts

A função validateConcurso recebe:

```ts
rule: { min: number; max: number; drawSize: number }
```

Ela valida:
- concurso inteiro positivo;
- data;
- quantidade de dezenas;
- inteiros;
- ordenação;
- duplicatas.

Mas não verifica:

```ts
d >= rule.min && d <= rule.max
```

Existe comentário indicando que a faixa seria validada separadamente, porém a validação da faixa não aparece no fluxo apresentado por loadData.

O motor possui validação própria do histórico, mas a validação de fronteira deve ocorrer também no loader, antes de outras páginas consumirem os dados.

## Correção

Dentro do loop:

```ts
if (d < rule.min || d > rule.max) {
  return `Concurso ${index}: dezena ${d} fora da faixa ` +
    `[${rule.min}, ${rule.max}]`;
}
```

Adicionar também:

```ts
if (!json || typeof json !== 'object') {
  return { ok: false, error: 'Resposta JSON inválida.' };
}
```

antes de acessar json.schemaVersion, para fornecer erro controlado mesmo com JSON null.

## Testes por modalidade

| Modalidade | Mínimo | Máximo | Sorteadas |
|---|---:|---:|---:|
| Mega-Sena | 1 | 60 | 6 |
| Lotofácil | 1 | 25 | 15 |
| Quina | 1 | 80 | 5 |
| Lotomania | 0 | 99 | 20 |

Testar:
- mínimo válido;
- máximo válido;
- mínimo − 1;
- máximo + 1;
- número decimal;
- string numérica;
- duplicata;
- array vazio;
- JSON null;
- modalidade desconhecida.

---

# 9. AUD-06 — FALLBACK LEGADO DE HISTÓRICO PRECISA SER VALIDADO

Prioridade: P1.
Status: confirmado.

Arquivo:
src/domain/generate-modules/index.ts

Fluxo atual:

```ts
if (request.historico && request.historico.length > 0) {
  const historicoMutavel = [...request.historico] as number[][];
  const validacaoHistorico =
    validarHistorico(historicoMutavel, request.modalidade);

  if (!validacaoHistorico.valido) {
    throw new Error(...);
  }

  historicoParaMotor = historicoMutavel;
}

const concursos =
  historicoParaMotor ?? extractConcursos(opcoesOriginais);
```

O histórico principal é validado, mas o histórico extraído de opcoes não passa pelo mesmo guard nesse ponto.

## Correção

Resolver primeiro a fonte e validar depois, uma única vez.

```ts
const historicoBruto =
  request.historico ?? extractConcursos(opcoesOriginais) ?? [];

const validacao = validarHistorico(
  historicoBruto,
  request.modalidade,
);

if (!validacao.valido) {
  throw new Error(
    `Histórico inválido para ${request.modalidade}: ${validacao.erro}`,
  );
}

const concursos = historicoBruto;
```

Decidir e documentar precedência:
1. request.historico, inclusive array vazio explicitamente fornecido.
2. opcoes.concursos legado somente quando request.historico for undefined.
3. Nenhum histórico quando ambas estiverem ausentes.

Não permitir que histórico vazio explícito seja substituído por outro histórico sem aviso.

## Testes

- Histórico principal válido.
- Histórico legado válido.
- Histórico legado inválido.
- Histórico principal vazio + legado não vazio.
- Histórico principal inválido + legado válido: deve falhar, não mascarar erro.
- Ambos ausentes.
- Precedência explícita.

---

# 10. AUD-07 — E0 E PESOS MANUAIS

Prioridade: P1.
Status: comportamento confirmado, decisão de produto necessária.

Arquivo:
src/domain/generate-modules/weights.ts

A função inicia pesos com 1, mas permite override manual:

```ts
let weights = dezenasValidas.map(() => 1);
if (pesosOverride !== undefined) {
  // aplicar override
}
```

Posteriormente:

```ts
if (!usarE1 && !usarE2 && usarE0) {
  weights = dezenasValidas.map(() => 1);
}
```

Este trecho redefine os pesos para 1. Contudo, quando E0 é combinado com outras flags, o comportamento precisa ser explicitamente definido e testado.

Também existe clamp:

```ts
weights[i] = Math.min(Math.max(weights[i] ?? 1, 1 / R), R);
```

O clamp pode mascarar pesos negativos ou zero antes da validação subsequente, dependendo do valor. NaN continua NaN, mas peso negativo pode virar 0,5.

## Correção

Validar entrada manual antes do clamp:

```ts
for (const peso of weights) {
  if (!Number.isFinite(peso) || peso < 0) {
    throw new Error('Pesos devem ser finitos e não negativos.');
  }
}
```

Definir contrato:
- E0 puro = uniforme.
- Pesos manuais = estratégia separada ou override explicitamente documentado.
- E0 combinado com E1/E2 = rejeitar configuração contraditória ou definir precedência clara.
- Não rotular geração ponderada como uniforme.

## Testes

- Peso negativo rejeitado.
- NaN rejeitado.
- Infinity rejeitado.
- E0 puro com histórico permanece uniforme.
- E1 com histórico usa frequência.
- E2 com histórico usa atraso.
- Padrões desativados não influenciam.
- Padrões ativados influenciam somente quando aplicável.
- Mesma seed e opções produzem mesma saída.

---

# 11. AUD-08 — ATUALIZAÇÃO E PROCEDÊNCIA DOS DADOS

Prioridade: P1.
Status: atualização atual não comprovada.

Arquivos inspecionados:
dist/data/mega-sena.json
dist/data/lotofacil.json
dist/data/quina.json
dist/data/lotomania.json

Snapshot do ZIP:

| Modalidade | Concursos | Último concurso | Última data |
|---|---:|---:|---|
| Mega-Sena | 3.091 | 3.091 | 26/11/2026 |
| Lotofácil | 3.840 | 3.840 | 27/11/2026 |
| Quina | 7.172 | 7.172 | 19/11/2026 |
| Lotomania | 3.004 | 3.004 | 27/11/2026 |

Data da auditoria: 27/12/2026.

Estas são datas do artefato empacotado, não uma confirmação de que a CAIXA publicou concursos específicos posteriores. Verificar diretamente a fonte oficial antes de determinar quais registros estão faltando.

Arquivos que devem ser auditados:
- .github/workflows/update-data.yml
- .github/workflows/deploy.yml
- etl/download-csvs.js
- etl/import.ts
- etl/check.ts
- public/data ou diretório equivalente
- astro.config.mjs
- configuração do service worker/PWA

## Requisitos

1. Registrar URL oficial da origem.
2. Registrar data/hora UTC da coleta.
3. Registrar último concurso obtido.
4. Registrar hash SHA-256 do CSV bruto.
5. Registrar versão do schema.
6. Rejeitar redução inesperada de concursos.
7. Rejeitar duplicatas e lacunas.
8. Não substituir histórico válido por resposta incompleta.
9. Garantir que atualização gere JSON efetivamente consumido pelo site.
10. Confirmar que deploy publica os novos dados.
11. Garantir que cache do service worker não entregue dados obsoletos indefinidamente.
12. Exibir data da última atualização e último concurso ao usuário.

## Teste de atualização

Simular:
- Download normal.
- HTTP 404.
- HTTP 500.
- Resposta HTML no lugar de CSV.
- CSV vazio.
- CSV truncado.
- Concurso repetido.
- Concurso faltante.
- Nova linha válida.
- Mesmo arquivo sem alterações.
- Alteração histórica retroativa.

## Critério de aceite

O pipeline deve falhar sem corromper o histórico quando a origem for inválida. Não implementar fallback silencioso para dados fictícios.

---

# 12. AUD-09 — DATAS FORA DE ORDEM NÃO DEVEM SER IGNORADAS

Prioridade: P1.
Status: confirmado.

Arquivo:
src/ui/load-data.ts

O loader rejeita concursos fora de ordem numérica e lacunas, mas quando a data é anterior à data do concurso precedente, apenas registra console.warn e continua.

Código atual:

```ts
if (prevData && dataAtual < prevData) {
  console.warn(...);
}
```

Datas iguais podem ser permitidas. Datas decrescentes devem ser tratadas como inconsistência, salvo regra oficial documentada para a modalidade.

## Correção

```ts
if (prevData && dataAtual < prevData) {
  return {
    ok: false,
    error: `Concurso ${c.concurso}: data anterior ao concurso precedente`,
  };
}
```

Antes de aplicar bloqueio, verificar se os arquivos históricos possuem alguma exceção oficial legítima. Se existir exceção, registrar explicitamente com referência e teste, não ignorar genericamente.

Também corrigir:

```ts
if (concursoNum in concursoSet)
```

para:

```ts
if (concursoSet.has(concursoNum))
```

O operador `in` verifica propriedades de objeto, não pertinência de elemento em Set. Embora a validação de ordem já impeça muitos casos duplicados, a verificação correta deve usar Set.has.

Testar duplicatas consecutivas e não consecutivas.

---

# 13. AUD-10 — WORKER NÃO UTILIZADO

Prioridade: P2.
Status: confirmado.

Arquivo:
src/ui/index-script.ts

A interface declara que a geração ocorre na thread principal. Existe arquivo:

src/workers/generate.worker.ts

Mas o fluxo principal chama generateGames diretamente.

Consequência:
- Operações síncronas podem bloquear a interface.
- As mensagens de progresso não garantem renderização entre fases internas.
- setTimeout antes da execução não transforma cálculo síncrono em processamento incremental.

## Correção opcional

Implementar worker corretamente usando Vite/Astro:

```ts
const worker = new Worker(
  new URL('../workers/generate.worker.ts', import.meta.url),
  { type: 'module' },
);
```

Definir contrato compartilhado:

```ts
type GenerateRequestMessage = {
  type: 'generate';
  payload: {
    modalidade: ModalidadeId;
    dezenasMarcadas: number[];
    opcoes: Record<string, unknown>;
    quantidade: number;
    historico: number[][];
    seed: number;
  };
};
```

Não manter dois contratos divergentes entre UI e worker.

Testar:
- Resultado igual entre worker e execução direta com seed fixa.
- Histórico transmitido integralmente.
- Janela idêntica.
- Erros propagados.
- Cancelamento.
- Nenhum listener duplicado.
- Nenhum worker órfão.

Esta melhoria não deve ser misturada com correção matemática. Primeiro estabilizar o domínio.

---

# 14. AUD-11 — TESTES DE INTEGRAÇÃO DA JANELA HISTÓRICA

Prioridade: P2.
Status: reforço obrigatório.

## Teste A — Últimos N concursos

Fixture artificial de Mega-Sena:

```ts
const historico = [
  [1, 2, 3, 4, 5, 6],
  [7, 8, 9, 10, 11, 12],
  [13, 14, 15, 16, 17, 18],
  [19, 20, 21, 22, 23, 24],
];
```

Para janela 2:
- Esperado: concursos 3 e 4.
- Frequência de 13 = 1.
- Frequência de 19 = 1.
- Frequência de 1 = 0.
- Atraso de 19 = 0.
- Atraso de 13 = 1.
- Atraso de 1 = 2, pois não aparece na janela.

Para janela 1:
- Frequência de 19 = 1.
- Frequência de 13 = 0.
- Atraso de 19 = 0.
- Atraso de 13 = 1.

## Teste B — Independência dos concursos fora da janela

```ts
const h1 = [
  [1,2,3,4,5,6],
  [7,8,9,10,11,12],
  [13,14,15,16,17,18],
];

const h2 = [
  [30,31,32,33,34,35],
  [7,8,9,10,11,12],
  [13,14,15,16,17,18],
];
```

Com janela 2, mesmos parâmetros e mesma seed:
- Pesos iguais.
- Estatísticas iguais.
- Jogos iguais, desde que timestamps/IDs sejam excluídos da comparação.

## Teste C — Sensibilidade dentro da janela

Alterar o último concurso, mantendo todos os demais iguais.

Verificar:
- Frequências esperadas mudam.
- Atrasos esperados mudam.
- Pesos mudam quando estratégia depende dessas métricas.

Não exigir que o jogo final sempre mude: amostragem aleatória e shrinkage podem produzir o mesmo resultado.

## Teste D — Estratégias

| Estratégia | Histórico necessário para pesos? | Expectativa |
|---|---|---|
| E0 uniforme | Não | Pesos iguais |
| E1 frequência | Sim | Frequências da janela |
| E2 atraso | Sim | Atrasos da janela |
| E3 filtros | Depende do filtro | Janela conforme implementação |
| E4 diversificação | Não necessariamente | Diversidade entre jogos |
| Padrões opt-in | Sim quando definidos historicamente | Somente se ativados |

Não exigir que E0 utilize histórico para ponderar números, pois isso contradiz a definição de uniforme.

## Teste E — Integração real da UI

Playwright:
1. Abrir página inicial.
2. Selecionar Mega-Sena.
3. Abrir ferramenta avançada.
4. Definir janela 10.
5. Selecionar E1.
6. Gerar 3 jogos.
7. Verificar metadata janelaReal=10.
8. Repetir com janela 50.
9. Verificar metadata janelaReal=50.
10. Interceptar fetch e conferir URL da modalidade.
11. Simular JSON inválido.
12. Confirmar mensagem de erro e ausência de resultados antigos.
13. Testar GitHub Pages com base path correto.
14. Repetir para as quatro modalidades.

---

# 15. AUD-12 — METADADOS HISTÓRICOS COMPLETOS

Prioridade: P2.

Atualmente a interface encaminha último concurso e data em payload, mas o motor trabalha apenas com arrays de dezenas. Isso impede identificar, dentro do próprio domínio, quais concursos compõem a janela.

## Contrato recomendado

```ts
export interface ConcursoHistorico {
  concurso: number;
  data: string;
  dezenas: readonly number[];
}
```

Resultado:

```ts
export interface HistoricoMeta {
  disponivel: boolean;
  quantidadeSolicitada: number;
  quantidadeDisponivel: number;
  quantidadeUtilizada: number;
  primeiroConcursoUtilizado?: number;
  ultimoConcursoUtilizado?: number;
  primeiraDataUtilizada?: string;
  ultimaDataUtilizada?: string;
}
```

Exemplo de exibição:

> Análise descritiva: últimos 100 concursos disponíveis.
> Intervalo: concurso X até concurso Y.
> Último resultado utilizado: DD/MM/AAAA.
> Estratégia: frequência histórica.
> Esta análise não altera a probabilidade oficial de sorteio.

Não afirmar que o histórico influencia todas as estratégias. Exibir se ele foi:
- usado para ponderação;
- usado apenas para filtros;
- não usado pela estratégia selecionada.

---

# 16. AUD-13 — VALIDAÇÃO INDEPENDENTE DOS CÁLCULOS

Prioridade: P2.

## 16.1. Frequência

Para histórico H:

```text
f(d) = Σ I(d ∈ concurso_i)
```

Invariante:

```text
Σ f(d) = T × k
```

desde que todos os concursos sejam válidos e tenham k dezenas distintas.

## 16.2. Atraso

Se o último concurso da janela contém d:

```text
atraso(d) = 0
```

Se a última ocorrência está na posição i de T registros:

```text
atraso(d) = T - 1 - i
```

Se não apareceu:

```text
atraso(d) = T
```

## 16.3. Média da soma

```text
media = (Σ soma(concurso_i)) / T
```

## 16.4. Variância amostral da soma

```text
s² = Σ (soma_i − media)² / (T − 1)
```

Para T=0 ou T=1, documentar retorno 0 como convenção de interface, não como estimativa estatística disponível.

## 16.5. Probabilidade hipergeométrica

```text
P(X=x) = C(K,x) × C(U−K,n−x) / C(U,n)
```

Onde:
- U = universo;
- K = dezenas sorteadas;
- n = dezenas apostadas;
- x = acertos.

Validar:
- Soma das probabilidades aproximadamente 1.
- Todos os termos entre 0 e 1.
- Casos impossíveis retornam 0.
- Combinações usam BigInt antes da divisão final.
- Não converter inteiros gigantes separadamente para Number sem verificar overflow.

## 16.6. Referências manuais de combinatória

```text
C(5,2) = 10
C(10,3) = 120
C(60,6) = 50.063.860
```

Para Mega-Sena simples:
```text
P(6 acertos) = 1 / 50.063.860
```

Validar contra fórmula combinatória e fonte oficial atual antes de publicar números na interface.

## 16.7. Amostragem ponderada

O código utiliza chaves exponenciais:

```text
key_i = -ln(U_i) / w_i
```

Seleciona as k menores chaves.

Verificar:
- pesos positivos;
- sem reposição;
- números únicos;
- tamanho exato;
- ordenação final;
- determinismo com seed;
- frequência empírica uniforme quando pesos iguais.

Não usar testes estatísticos aleatórios frágeis como único critério. Utilizar seed fixa, tolerâncias justificadas e número suficiente de repetições.

---

# 17. AUD-14 — TRANSPARÊNCIA E RESPONSABILIDADE ESTATÍSTICA

Prioridade: P2.

Adicionar à página Como Funciona:

## Frequência histórica

Contagem das ocorrências de cada dezena dentro da janela selecionada.

## Atraso

Quantidade de concursos decorridos desde a última ocorrência dentro da janela. Se a dezena não ocorreu, o atraso é igual ao tamanho da janela.

## Estratégia uniforme

Todas as combinações válidas têm a mesma probabilidade de serem selecionadas pelo gerador uniforme ideal, dentro das restrições configuradas.

## Estratégia ponderada

A ferramenta altera a distribuição interna de seleção dos jogos com base em critérios descritivos. Isso não significa que o sorteio oficial favoreça as dezenas selecionadas.

## Filtros

Restringem o conjunto de jogos apresentados. Não aumentam a probabilidade intrínseca de uma combinação específica ser sorteada.

## Taxa de aceitação

Métrica operacional:

```text
jogos/candidatos aceitos ÷ tentativas
```

Não é probabilidade de premiação.

## Aviso permanente

> O histórico é utilizado para organização e análise descritiva dos jogos. Resultados anteriores não garantem resultados futuros. Em um sorteio justo, combinações válidas possuem as probabilidades estabelecidas pelas regras oficiais.

---

# 18. ORDEM OBRIGATÓRIA DE IMPLEMENTAÇÃO

## Fase 1 — Diagnóstico e testes de regressão

1. Criar testes que reproduzam AUD-01 e AUD-02 antes da correção.
2. Criar testes de parseRequest.
3. Criar testes de janela vazia.
4. Criar testes de validação de faixa.
5. Registrar comportamento atual.

## Fase 2 — Correção matemática

1. Corrigir shrinkage global.
2. Corrigir origem explícita do universo no qui-quadrado.
3. Validar resultados com cálculo independente.
4. Revisar documentação matemática.
5. Não alterar algoritmos sem evidência.

## Fase 3 — Contrato histórico

1. Preservar histórico no parser.
2. Unificar validação principal e legado.
3. Corrigir janela real.
4. Validar dados no loader.
5. Corrigir validação de duplicatas com Set.has.
6. Corrigir cronologia.
7. Preservar precedência de fontes.

## Fase 4 — Integração

1. Testar interface.
2. Testar todas as modalidades.
3. Testar janela 1, 10, 50, 100 e superior ao histórico.
4. Testar histórico inválido.
5. Testar falha de rede.
6. Testar GitHub Pages e base path.

## Fase 5 — Atualização de dados

1. Inspecionar workflow.
2. Comparar com fonte oficial.
3. Validar CSV.
4. Validar JSON gerado.
5. Confirmar atualização no artefato de build.
6. Verificar cache e deploy.
7. Não inventar dados ausentes.

## Fase 6 — Desempenho

1. Medir tempo real.
2. Avaliar worker.
3. Implementar somente se necessário ou desejado.
4. Garantir paridade com motor direto.

## Fase 7 — Documentação final

Criar:
- docs/HISTORICO_E_JANELAS.md
- docs/METODOLOGIA_ESTATISTICA.md
- docs/VALIDACAO_DADOS.md
- docs/RELATORIO_AUDITORIA_FINAL.md

Evitar criar documentação redundante caso o repositório já possua estrutura equivalente; atualizar documentos existentes.

---

# 19. COMANDOS DE VALIDAÇÃO

Conforme package.json inspecionado:

```bash
node --version
npm --version
npm ci
npm run test:unit
npm run data:check
npm run check
npm run build
npx astro check
npx playwright install chromium
npm run test:e2e
```

Executar inicialmente os testes focalizados:

```bash
npx vitest run src/domain/stats.test.ts
npx vitest run src/domain/stats-reference.test.ts
npx vitest run src/domain/generate.test.ts
npx vitest run src/domain/weights.test.ts
npx vitest run src/ui/load-data.test.ts
```

Ajustar caminhos conforme arquivos efetivamente existentes. Não afirmar execução de arquivo de teste inexistente.

Executar:

```bash
git status --short
git diff --check
git diff --stat
git diff
```

Se `npm run check` incluir arquivos gerados ou artefatos não pertinentes, não ocultar falhas. Documentar escopo e corrigir configuração somente quando justificável.

## Relatório obrigatório do Nemotron

```markdown
# Relatório final

## Resumo
...

## Defeitos reproduzidos
...

## Correções implementadas
...

## Arquivos alterados
| Arquivo | Alteração | Motivo |
|---|---|---|

## Testes executados
| Comando | Resultado real | Observação |
|---|---|---|

## Validação matemática
...

## Validação da janela histórica
...

## Validação dos dados
...

## Pendências
...

## Limitações
...
```

---

# 20. DEFINIÇÃO DE PRONTO (DEFINITION OF DONE)

Não declarar a auditoria concluída até que:

- [ ] O histórico principal seja preservado em todos os caminhos públicos.
- [ ] O histórico legado receba validação equivalente.
- [ ] A janela efetiva seja exatamente min(solicitada, disponível).
- [ ] Histórico vazio seja informado como zero.
- [ ] Frequência seja calculada somente sobre a janela efetiva.
- [ ] Atraso seja calculado somente sobre a janela efetiva.
- [ ] Shrinkage utilize universo completo.
- [ ] Lotomania seja explicitamente 0–99.
- [ ] Qui-quadrado não infira origem pelo mínimo observado.
- [ ] p-valores sejam identificados como aproximados quando aplicável.
- [ ] Dados inválidos sejam rejeitados.
- [ ] Nenhum dado fictício seja utilizado silenciosamente.
- [ ] Mesma seed e entradas produzam mesmo resultado numérico.
- [ ] Concursos fora da janela não alterem cálculos.
- [ ] Estratégias uniformes e históricas sejam diferenciadas.
- [ ] As quatro modalidades tenham testes.
- [ ] Testes unitários passem.
- [ ] Testes E2E passem.
- [ ] Build passe.
- [ ] Verificação TypeScript passe.
- [ ] Atualização dos dados seja comparada com fonte oficial.
- [ ] Interface informe o intervalo histórico.
- [ ] Disclaimer esteja visível.
- [ ] Git diff seja revisado.
- [ ] Relatório final contenha resultados reais.

---

# 21. OBSERVAÇÕES IMPORTANTES PARA O PROPRIETÁRIO

1. A janela de análise e a quantidade de jogos a gerar são parâmetros distintos. Exemplo: analisar 100 concursos e gerar 3 jogos.
2. Alterar a janela pode alterar estatísticas e pesos, mas não garante jogos finais diferentes.
3. E0 uniforme não deve ser forçado a utilizar frequência histórica.
4. E1 e E2 podem utilizar o histórico sem que isso aumente a chance de premiação.
5. A taxa de aceitação do gerador não é probabilidade de ganhar.
6. Um histórico atualizado melhora a fidelidade descritiva, não a previsibilidade de um sorteio independente.
7. A auditoria estática não substitui execução de testes.
8. A pasta dist representa um artefato do ZIP, não necessariamente a versão atualmente publicada.
9. Não há garantia absoluta de ausência de bugs. O objetivo é estabelecer evidência reproduzível de correção.

---

# 22. CONCLUSÃO

O problema principal não é ausência de envio do histórico pela interface. O caminho principal efetivamente carrega e encaminha os dados.

As prioridades são:

1. Corrigir a inconsistência do shrinkage em subconjuntos.
2. Corrigir o universo explícito do qui-quadrado.
3. Preservar histórico no parser.
4. Corrigir metadados da janela vazia.
5. Validar a faixa das dezenas.
6. Unificar validação do histórico principal e legado.
7. Verificar atualização e cache.
8. Criar testes de integração e regressão.

Implemente as correções por fases, rode os testes reais e entregue o relatório final com evidências. Não declare o projeto 100% validado antes da conclusão dessas verificações.
