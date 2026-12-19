# Auditoria técnica e plano de correções — Jogo na Hora

**Base da auditoria:** `Projeto-Loteria.zip` enviado pelo mantenedor + site publicado em `https://ivanmamedio.github.io/Projeto-Loteria/`  
**Data:** 17/12/2026  
**Escopo prioritário:** geradores, seleção de dezenas, histórico, estratégias, filtros, pesos, probabilidades e validação estatística.

> **Instrução para execução:** este documento é um plano de correção. Não reescreva o projeto inteiro, não substitua a arquitetura por um gerador aleatório simples e não remova funcionalidades sem justificar. Faça alterações pequenas, isoladas, testadas e compatíveis com a arquitetura atual. Preserve o comportamento documentado que estiver correto.

---

## 1. Resumo executivo

A falha relatada é reproduzível pela leitura do código: a interface confunde **pool de dezenas candidatas** com **tamanho da aposta**.

Na Mega-Sena, por exemplo, o usuário pode disponibilizar até as 60 dezenas como universo candidato; o gerador deve escolher 6 delas para cada jogo. O limite de 20 dezenas é o máximo de uma aposta oficial, não o máximo do pool usado pelo algoritmo.

O domínio já reconhece essa distinção: `src/domain/guards.ts`, em `validarParametrosGeracao`, documenta que `dezenasMarcadas` é o pool de números e aceita o universo completo, desde que haja dezenas suficientes. A camada de interface contradiz essa regra.

### Problemas prioritários encontrados

| ID | Prioridade | Arquivo(s) | Problema |
|---|---|---|---|
| G-01 | **P0** | `src/ui/index-script.ts` | Pool de candidatas é validado incorretamente contra `maxDezenas`; 60 candidatas na Mega-Sena geram o erro “máximo 20”. |
| G-02 | **P0** | `src/ui/index-script.ts` | Botão fica desabilitado quando a seleção manual passa do mínimo, embora selecionar mais dezenas seja permitido. |
| G-03 | **P0** | `src/ui/index-script.ts` | “Marcar todos” seleciona apenas `maxDezenas`, não o universo candidato; o botão pode ficar desabilitado logo depois. |
| G-04 | **P0** | `src/ui/index-script.ts` | Gerador rápido do hero reutiliza a seleção manual do gerador avançado. Os dois fluxos precisam ter semânticas distintas. |
| G-05 | **P1** | `src/pages/index.astro`, `src/ui/index-script.ts` | O gerador rápido usa a estratégia selecionada no avançado; o padrão atual é E0, que não usa o histórico para ponderar dezenas. |
| G-06 | **P1** | `src/domain/generate-modules/index.ts` | E4 não trata corretamente pool parcial de candidatos: se encontra de 1 a `q-1` candidatos, não executa fallback e termina com erro genérico. |
| G-07 | **P1** | `src/domain/generate-modules/index.ts` | Fallbacks registrados antes de uma chamada recursiva são perdidos, pois a chamada retorna outro resultado e descarta o array local. |
| C-01 | **P1** | `src/domain/weights.ts`, `src/domain/generate-modules/weights.ts` | Semântica de E2 é contraditória: o helper `atrasoPonderado` dá mais peso a menor atraso, enquanto o gerador E2 dá mais peso a maior atraso. |
| C-02 | **P1** | `src/domain/describe.ts`, `src/domain/probability.ts` | Probabilidade do prêmio máximo da Lotomania considera apenas 20 acertos e não soma a faixa de 0 acertos, que também é premiada. |
| C-03 | **P1** | `src/domain/validation.ts` | Testes de KS convertem limiares Monte Carlo em p-valores fixos 0,01/0,05/0,1; esses valores discretizados não são adequados para Holm-Bonferroni. |
| C-04 | **P1** | `src/domain/validation.ts` | Autocorrelação pode produzir `NaN` quando a série de atrasos tem variância zero. |
| D-01 | **P1** | `public/data/*.json` | Os quatro históricos incluídos no ZIP estão desatualizados: `updatedAt` é 13/11/2026 e os últimos concursos são de 10–11/11/2026. |
| T-01 | **P1** | `e2e/generation.spec.ts` | O teste e2e não confirma que jogos foram gerados; apenas verifica que o botão continua habilitado. |
| M-01 | **P2** | `src/domain/rules.ts` | Existem duas tabelas de regras (`MODALIDADES` e `RULES`), sujeitas a divergência. |
| M-02 | **P2** | `src/domain/sampling.ts` | `safeRng` tenta limitar o valor máximo com `1 - Number.MIN_VALUE`, que pode arredondar para `1` em JavaScript. |
| M-03 | **P2** | `src/ui/load-data.ts`, `src/ui/index-script.ts` | O carregador verifica apenas `schemaVersion`; não valida a estrutura e a integridade do histórico antes do uso. |

---

## 2. Correções obrigatórias do gerador

### G-01 — Separar pool de candidatas do tamanho da aposta

**Diagnóstico**

Em `src/ui/index-script.ts`, função `executarSorteio`, o código atual:

1. Usa todas as dezenas marcadas se a quantidade marcada for pelo menos o mínimo.
2. Se a quantidade passar de `regras.maxDezenas`, rejeita a entrada.
3. Isso impede o usuário de disponibilizar o universo inteiro como pool de candidatas.

Trecho responsável:

```ts
if (marcadas.length >= minDezenas) {
  dezenasMarcadas = marcadas;
} else if (autoSelecionar.checked) {
  dezenasMarcadas = dezenasDoUniverso(mod as ModalidadeId);
}

// Este teste está no nível errado:
if (dezenasMarcadas.length > regras.maxDezenas) {
  // erro "máximo para modalidade"
}
```

**Regra correta**

- `dezenasMarcadas` representa o conjunto de candidatas disponíveis para o algoritmo.
- `tamanhoAposta` representa quantas dezenas serão escolhidas em cada jogo.
- `maxDezenas` limita o tamanho de uma aposta oficial, não o tamanho do pool.
- Para Mega-Sena, pool de 60 candidatas com aposta de 6 é válido.
- Para Lotofácil, pool de 25 candidatas com aposta de 15 é válido.
- Para Quina, pool de 80 candidatas com aposta de 5 é válido.
- Para Lotomania, pool de 100 candidatas com aposta fixa de 50 é válido.

**Implementação solicitada**

1. Remover da interface a validação que compara `dezenasMarcadas.length` com `regras.maxDezenas`.
2. Manter validação de:
   - modalidade válida;
   - dezenas inteiras;
   - dezenas dentro do universo;
   - ausência de duplicatas;
   - pool com pelo menos `regras.minDezenas`;
   - tamanho da aposta dentro de `minDezenas` e `maxDezenas`.
3. Usar `validarParametrosGeracao`/`validarDezenasUniverso` como fonte única sempre que possível.
4. Não afrouxar a validação do tamanho de cada jogo. Cada jogo gerado deve continuar respeitando o tamanho oficial da aposta.

**Critério de aceite**

- Mega-Sena: pool de 60, aposta 6 → gera jogos válidos.
- Lotofácil: pool de 25, aposta 15 → gera jogos válidos.
- Quina: pool de 80, aposta 5 → gera jogos válidos.
- Lotomania: pool de 100 (0–99), aposta 50 → gera jogos válidos.
- Pool menor que o mínimo → erro claro antes de iniciar o algoritmo.
- Uma aposta individual acima do máximo oficial → rejeitada.

### G-02 — Corrigir estado do botão Gerar

**Diagnóstico**

`atualizarBotao()` usa atualmente:

```ts
btn.disabled = selectedCount > min;
```

Isso desabilita o botão assim que o usuário seleciona mais que o mínimo. Também pode mostrar “faltam -N dezenas”.

**Implementação solicitada**

A habilitação deve considerar a semântica real:

- Com seleção automática ligada e nenhuma seleção manual: botão habilitado.
- Com seleção manual abaixo do mínimo e seleção automática desligada: botão desabilitado ou erro preventivo.
- Com seleção manual igual ou acima do mínimo: botão habilitado, desde que a seleção seja um pool válido.
- Nunca usar `maxDezenas` para limitar a quantidade de candidatas.
- Corrigir o texto de estado para nunca exibir quantidade negativa de dezenas faltantes.

O estado do botão deve ser atualizado após:
- alterar modalidade;
- marcar/desmarcar dezena;
- limpar seleção;
- marcar todas;
- alterar checkbox de seleção automática;
- alterar quantidade de jogos.

### G-03 — Corrigir “Marcar todos”

O botão se chama “Marcar todos”, mas atualmente adiciona somente as primeiras `maxDezenas` dezenas do universo.

**Implementação solicitada**

- “Marcar todos” deve marcar todas as dezenas do universo da modalidade.
- A seleção de todas as dezenas deve ser válida como pool de candidatas.
- Não confundir essa ação com “montar uma aposta com todas as dezenas”.
- O gerador continuará escolhendo apenas `tamanhoAposta` dezenas por jogo.
- Se a intenção de produto for oferecer “selecionar aposta máxima”, criar um comando separado e com nome explícito, sem reutilizar “Marcar todos”.

### G-04 — Isolar o gerador rápido do gerador avançado

**Diagnóstico**

O botão `btn-sorteio-hero` chama a mesma função `executarSorteio()` usada pelo gerador avançado. A função consulta o `Set` global `selecionadas`, portanto uma seleção manual feita no avançado pode interferir no gerador rápido.

**Implementação solicitada**

Criar uma resolução explícita do pool, por exemplo:

```ts
type GenerationMode = 'quick' | 'advanced';

function resolveCandidatePool(
  modalidade: ModalidadeId,
  mode: GenerationMode,
  selected: readonly number[],
  autoSelect: boolean,
): number[] {
  // Implementar regras descritas abaixo.
}
```

Regras:

**Modo rápido (hero)**
- Ignorar completamente `selecionadas`.
- Usar sempre o universo completo da modalidade como pool.
- Não depender de uma seleção manual anterior.
- Gerar uma única aposta com o tamanho padrão da modalidade.
- Exibir resultado e metadados próprios do fluxo rápido.

**Modo avançado**
- Se o usuário selecionou dezenas suficientes, usar exatamente esse conjunto como pool.
- Se não selecionou dezenas e a seleção automática está ligada, usar o universo completo.
- Se selecionou menos que o mínimo e a seleção automática está desligada, informar quantas dezenas faltam.
- Nunca completar a seleção com as primeiras dezenas em ordem crescente.
- Não alterar a seleção manual do usuário silenciosamente.

Extrair essa resolução para uma função pura e cobrir com testes unitários. Não duplicar regras em handlers de interface.

### G-05 — O gerador rápido precisa realmente usar o histórico

**Diagnóstico**

A estratégia inicial do `<select id="estrategia">` em `src/pages/index.astro` é E0. E0 é uniforme e, corretamente, não usa pesos históricos. O gerador rápido reutiliza essa estratégia, então a ação “Gerar meu primeiro jogo” não aplica necessariamente os cálculos históricos que o mantenedor espera.

**Implementação solicitada**

- Definir explicitamente a estratégia automática do modo rápido.
- Para uma geração histórica simples, usar E1 (frequência histórica) como padrão do modo rápido, ou documentar e justificar outra estratégia.
- Não aplicar E4 em geração de um único jogo: diversificação entre jogos não tem efeito útil quando `q = 1`.
- E3 deve permanecer opcional e não pode ser descrito como previsão.
- O modo avançado deve continuar respeitando a estratégia selecionada pelo usuário.
- O modo rápido não deve depender do valor atual do select avançado.
- O histórico deve ser carregado antes de calcular pesos; em caso de falha, apresentar mensagem explícita e não fingir que houve análise histórica.

**Importante sobre a comunicação do produto**

Frequência e atraso descrevem resultados passados. Em sorteios independentes, não aumentam a probabilidade matemática de uma dezena sair no próximo concurso. A interface deve dizer que o histórico é usado para ponderação/organização descritiva, não como previsão.

### Testes obrigatórios para G-01 a G-05

Criar testes puros para `resolveCandidatePool` (ou nome equivalente):

| Modalidade | Seleção manual | Automática | Resultado esperado |
|---|---:|---|---|
| Mega-Sena | nenhuma | ligada | pool 1–60 |
| Mega-Sena | 8 dezenas | ligada/desligada | pool com as 8 selecionadas |
| Mega-Sena | 5 dezenas | desligada | erro: faltam 1 |
| Mega-Sena | 60 dezenas | ligada | pool com 60, não erro de máximo 20 |
| Lotofácil | nenhuma | ligada | pool 1–25 |
| Quina | nenhuma | ligada | pool 1–80 |
| Lotomania | nenhuma | ligada | pool 0–99 |
| Lotomania | 50 dezenas | desligada | pool com as 50 selecionadas |

Criar testes e2e reais para:
- clique em “Gerar meu primeiro jogo”;
- geração avançada sem seleção manual;
- geração avançada com seleção manual;
- seleção de todas as dezenas;
- alternância de modalidade;
- garantir que cada jogo tenha o tamanho oficial correto;
- garantir dezenas únicas, ordenadas e dentro do universo;
- garantir que os jogos do lote sejam distintos quando houver combinações suficientes.

---

## 3. Correções na lógica de geração e fallback

### G-06 — E4 precisa tratar pools parciais

Em `src/domain/generate-modules/index.ts`, no ramo E4, o fallback só é acionado quando:

```ts
if (pool.length === 0) {
  // fallback
}
```

Se o algoritmo encontrar de 1 a `q - 1` candidatos, `diversifyWithSA()` pode devolver menos jogos que o solicitado e o fluxo termina em `Não foi possível gerar jogos distintos.`.

**Correção**

- Tratar `pool.length < q`, não apenas `pool.length === 0`.
- Antes de tentar gerar, calcular o número máximo de combinações disponíveis no pool: `C(pool.length, tamanhoAposta)` não é a fórmula correta, pois o pool tem `n` candidatas e o tamanho do jogo é `k`; usar `C(poolSize, betSize)`.
- Comparar a capacidade combinatória com a quantidade solicitada.
- Se a capacidade for menor que `q`, retornar erro de domínio claro, explicando que não existem combinações distintas suficientes com a seleção atual.
- Se houver combinações suficientes, mas E3/E4 impedir a quantidade, aplicar fallback documentado e manter o resultado parcial apenas se isso fizer parte de uma decisão explícita de produto.
- Nunca repetir jogos silenciosamente para preencher a quantidade.

### G-07 — Preservar histórico de fallbacks

Atualmente, o código adiciona dados a `fallbacksAplicados` e depois retorna diretamente o resultado de uma chamada recursiva de `generateGames`. O array local da chamada anterior é descartado.

**Correção**

- Refatorar fallback para um fluxo iterativo ou combinar explicitamente os metadados da chamada anterior com os da chamada seguinte.
- Preservar:
  - estratégia solicitada;
  - estratégias efetivamente aplicadas;
  - filtros removidos;
  - motivo;
  - profundidade;
  - taxa de aceitação original e final.
- A UI deve mostrar aviso também no hero quando ocorrer fallback.
- `meta.estrategiasAtivas` não pode afirmar que uma estratégia foi aplicada se ela foi removida durante fallback.
- Não esconder fallback em `console.warn`.

### G-08 — Não permitir que o fallback mude silenciosamente para E0

O último recurso atualmente troca a estratégia para E0. Isso pode ser aceitável apenas como fallback explícito, nunca como resultado silencioso.

**Correção**

- Mostrar claramente que o resultado foi gerado em modo uniforme após remoção das estratégias.
- Preservar o motivo e as estratégias removidas.
- Permitir que o usuário cancele ou tente novamente com parâmetros menos restritivos.
- Testar o cenário de filtros impossíveis e confirmar que a interface informa a alteração.

---

## 4. Auditoria dos pesos e estratégias

### C-01 — Unificar a semântica de E2 (atraso)

Há duas implementações incompatíveis:

- `src/domain/weights.ts` → `atrasoPonderado()` reduz o peso quando o atraso aumenta.
- `src/domain/generate-modules/weights.ts` → `atrasoWeights()` aumenta o peso quando o atraso aumenta.
- A descrição da estratégia E2 no site diz “Mais Atrasadas”, isto é, prioriza dezenas com maior atraso.

**Correção**

1. Definir formalmente o significado de E2: “priorizar dezenas com maior atraso histórico” ou “priorizar dezenas com menor atraso”.
2. Alinhar descrição do site, funções, comentários, testes e metodologia.
3. Como a UI atual define E2 como “Mais Atrasadas”, a implementação do gerador principal deve manter a relação crescente se essa continuar sendo a decisão de produto.
4. Remover ou adaptar o helper legado contraditório.
5. Criar teste que valide a função realmente chamada por `calculateWeights`, não apenas `atrasoPonderado`.

### C-02 — Validar parâmetros de pesos

`betaFromOpcoes()` aceita qualquer número finito, inclusive zero e valores negativos.

**Correção**

- Definir intervalo válido documentado para `beta` (por exemplo, positivo e limitado).
- Rejeitar ou limitar valores fora do intervalo.
- Garantir que todos os pesos finais sejam finitos e estritamente positivos.
- Se um override de frequências/atrasos/pesos vier inválido, retornar erro de validação específico em vez de deixar `sampleWeighted` falhar posteriormente.
- Adicionar testes para `NaN`, `Infinity`, valores negativos, zero, arrays com tamanho incorreto e dezenas ausentes.

### C-03 — E1 deve incluir todo o universo

A implementação principal `frequencyWeights()` recebe um array alinhado a `dezenasValidas`, que atualmente pode representar todo o universo. Manter essa invariável.

**Correção**

- Garantir que dezenas que nunca apareceram tenham frequência zero e recebam peso suavizado válido.
- Não construir o vetor de pesos apenas a partir das dezenas observadas no histórico.
- Testar explicitamente uma dezena com frequência zero.
- Confirmar que a média teórica usada em E1 é `totalConcursos * dezenasSorteadas / universo`.

### C-04 — Diferenciar estratégias de filtros

E3 é um filtro de aceitação, não um peso probabilístico. E4 é diversificação entre jogos. Não os tratar como se alterassem a probabilidade do sorteio.

**Correção**

- Manter a separação entre cálculo de pesos (E1/E2), filtros (E3) e diversificação de lote (E4).
- Documentar taxa de aceitação como métrica de processamento, não como chance de prêmio.
- Garantir que E4 só seja aplicado quando a quantidade de jogos justificar diversificação.

---

## 5. Auditoria de probabilidades e cálculos

### C-05 — Lotomania: somar as duas faixas de prêmio máximo

Em `src/domain/describe.ts`, a probabilidade exibida para o prêmio máximo usa:

```ts
oneIn(universo, aposta, dezenasSorteadas, dezenasSorteadas)
```

Isso calcula apenas a probabilidade de acertar as 20 dezenas. Na Lotomania, também existe prêmio máximo para 0 acertos.

**Correção**

- Criar função de probabilidade de prêmio máximo por modalidade.
- Para Lotomania, somar as probabilidades mutuamente exclusivas de 20 acertos e 0 acertos.
- Para as demais modalidades, manter o evento correspondente à faixa máxima.
- Não somar eventos sobrepostos.
- Atualizar o texto de descrição para “probabilidade de obter uma das faixas do prêmio máximo”, se for essa a métrica exibida.
- Validar os valores com cálculo independente usando BigInt e uma segunda implementação de referência.

### C-06 — Validar a API de combinatória

`combCached`, `oneIn` e as funções hipergeométricas são centrais para as páginas de probabilidade, descrição e filtros.

**Correção**

Adicionar validação explícita para:
- parâmetros inteiros;
- `n >= 0`;
- `0 <= k <= n` (ou retorno definido para casos impossíveis);
- denominador diferente de zero;
- eventos impossíveis;
- limites de `N`, `K`, `n` e `k` nas hipergeométricas.

Não permitir que entradas inválidas produzam `NaN`, `Infinity` ou resultados apresentados como probabilidades válidas.

### C-07 — Manter precisão no cálculo

- Continuar usando BigInt para coeficientes binomiais e frações exatas.
- Converter para `Number` somente na etapa de exibição/visualização quando necessário.
- Não converter numerador e denominador grandes para `Number` antes de dividir se isso puder perder precisão.
- Testar valores de referência das quatro modalidades e apostas maiores permitidas.
- Para probabilidades muito pequenas, exibir fração/“1 em X” sem arredondamento incorreto.

---

## 6. Auditoria da validação estatística

### C-08 — Corrigir p-valores Monte Carlo antes de Holm-Bonferroni

Em `src/domain/validation.ts`, `ksTest()` recebe limiares Monte Carlo e atribui p-valores fixos:
- 0,01 quando passa do limiar de 1%;
- 0,05 quando passa do limiar de 5%;
- 0,1 caso contrário.

Depois, `gerarRelatorioValidacao()` aplica Holm-Bonferroni sobre esses p-valores. Isso não representa p-valores Monte Carlo reais e a discretização impede que o procedimento de múltiplos testes funcione corretamente.

**Correção**

- Durante a simulação nula, contar quantas estatísticas simuladas são iguais ou mais extremas que a observada.
- Calcular p-valor Monte Carlo como `(excedências + 1) / (réplicas + 1)`.
- Usar os p-valores reais no ajuste de Holm-Bonferroni.
- Se o número de réplicas não permitir resolução suficiente para o número de testes, aumentar as réplicas ou declarar a limitação.
- Não usar p-valores artificiais 0,01/0,05/0,1 como entrada de Holm.
- Criar testes com dados sintéticos nulos e cenários com anomalias controladas.

### C-09 — Tratar variância zero em autocorrelação

Em `autocorrelacaoAtrasos()`, a variância da série de gaps pode ser zero. A divisão por `variancia` produz `NaN`.

**Correção**

- Detectar `variancia === 0` antes do cálculo de ACF.
- Definir uma resposta estatística explícita para série constante, em vez de classificar silenciosamente como “sem memória”.
- Garantir que `acf`, `pValues`, `ljungBox.stat` e `ljungBox.pValue` nunca contenham `NaN` ou `Infinity`.
- Cobrir série constante, série curta, série vazia e série com variância positiva.

### C-10 — Não superinterpretar o teste KS

Os gaps são dados discretos e a aproximação assintótica padrão do KS contínuo não é exata nesse cenário.

**Correção**

- Priorizar p-valores Monte Carlo sob a distribuição nula discreta adequada.
- Se o KS assintótico for mantido como fallback, rotular como aproximação e não misturar seu resultado com o teste calibrado.
- Documentar as hipóteses e limitações de cada teste.
- Não interpretar “não rejeitar H0” como prova de aleatoriedade; usar “compatível com o modelo testado”.

### C-11 — Verificar custo computacional da validação

`gerarRelatorioValidacao()` simula milhares de históricos completos e percorre universo/dezenas repetidamente. Para históricos grandes, isso pode bloquear a interface.

**Correção**

- Medir tempo e memória com os quatro históricos reais.
- Evitar recalcular limiares Monte Carlo em cada renderização.
- Considerar cache por modalidade, quantidade de concursos, parâmetros e versão do algoritmo.
- Executar cálculo pesado em Web Worker ou apresentar progresso/cancelamento.
- Não reduzir o rigor estatístico silenciosamente para melhorar performance.

---

## 7. Histórico, dados e validação de entrada

### D-01 — Atualizar os JSONs históricos

No ZIP analisado, os quatro arquivos apresentam `updatedAt` de 13/11/2026:
- Mega-Sena: concurso 3084, 10/11/2026;
- Lotofácil: concurso 3827, 11/11/2026;
- Quina: concurso 7165, 11/11/2026;
- Lotomania: concurso 2998, 11/11/2026.

O site não pode afirmar atualização após cada sorteio enquanto os arquivos publicados estiverem defasados.

**Correção**

1. Executar o workflow de atualização de dados com `force = true`, se disponível.
2. Conferir a origem e a resposta de cada modalidade.
3. Atualizar os JSONs somente após validar:
   - schema;
   - modalidade;
   - sequência de concursos;
   - ausência de duplicatas;
   - tamanho correto do sorteio;
   - faixa válida das dezenas;
   - datas e ordenação;
   - concurso mais recente.
4. Confirmar que o workflow dispara o deploy depois do commit dos dados.
5. Exibir no site a data real de atualização e o último concurso por modalidade.
6. Em caso de fonte indisponível, preservar a última base válida e mostrar aviso de defasagem.

### D-02 — Validar a estrutura do JSON no carregamento

`src/ui/load-data.ts` verifica `schemaVersion`, mas aceita schema ausente e retorna o objeto sem validação estrutural. Depois, `index-script.ts` presume que `concursos` existe e que cada item possui `dezenas`.

**Correção**

- Validar objeto raiz, modalidade, `concursos`, `updatedAt`, `source` e estrutura de cada concurso.
- Validar tamanho do sorteio e faixa das dezenas usando as regras da modalidade.
- Validar ordenação cronológica/numérica e ausência de duplicatas.
- Rejeitar dados inválidos com mensagem clara.
- Decidir explicitamente se schema ausente é compatibilidade permitida; se for, documentar e testar.
- Nunca transformar falha de carregamento em histórico vazio sem informar o usuário.

### D-03 — Conferir a ordem do histórico

Os JSONs do ZIP estão em ordem crescente de concurso, e `ultimosN()` usa `slice` no final do array. Manter essa relação como contrato.

**Correção**

- Validar que o último item é o concurso mais recente.
- Se a origem vier em ordem decrescente, normalizar no ETL antes de publicar.
- Adicionar teste com histórico conhecido em ordem crescente e decrescente.
- Garantir que atraso e frequência usem a janela pretendida, não concursos antigos por engano.

---

## 8. Testes e qualidade de engenharia

### T-01 — Substituir o e2e superficial

O teste atual em `e2e/generation.spec.ts` clica no botão e verifica que ele continua habilitado. Isso passa mesmo quando nenhum jogo aparece.

**Correção**

O e2e deve afirmar:
- quantidade exata de cards;
- tamanho correto de cada aposta;
- dezenas dentro do universo;
- dezenas únicas;
- jogos distintos;
- ausência de alertas inesperados;
- metadados coerentes com a estratégia;
- indicação visível quando houver fallback.

Adicionar casos para:
1. Mega-Sena com pool completo.
2. Mega-Sena com 8 candidatas manuais.
3. Lotofácil sem seleção manual.
4. Quina sem seleção manual.
5. Lotomania com 100 candidatas e aposta de 50.
6. Combinado com E1+E3+E4.
7. E4 com quantidade de combinações insuficiente.
8. Histórico indisponível ou inválido.
9. Troca de modalidade depois de uma seleção manual.

### T-02 — Tornar testes determinísticos

`src/domain/filters.test.ts` usa `Math.random()` em simulações. Isso pode gerar flutuação e falhas intermitentes.

**Correção**

- Usar PRNG com seed fixa nas simulações.
- Registrar a seed no teste.
- Separar testes determinísticos de testes estatísticos de tolerância.
- Em testes Monte Carlo, escolher réplicas e margens de tolerância justificadas.
- Evitar asserts que dependam de um resultado aleatório específico sem seed.

### T-03 — Cobrir o contrato entre UI e domínio

Criar testes que garantam que:
- o front envia o pool completo quando não há seleção manual e auto está ativa;
- o front envia somente o pool manual quando o usuário seleciona dezenas;
- a quantidade de dezenas por jogo vem das regras da modalidade;
- `maxDezenas` nunca é aplicado ao tamanho do pool;
- o modo rápido ignora a seleção manual;
- o modo avançado respeita a seleção manual.

### T-04 — Verificação automatizada no CI

Adicionar ao CI:
- `npm run check`;
- `npx tsc --noEmit`;
- `npm run test:unit -- --coverage`;
- `npm run build`;
- e2e Playwright em ambiente de preview quando viável;
- `npm run data:check`.

Não usar `|| echo` para mascarar falhas estruturais. Se dados defasados forem apenas aviso, separar explicitamente erro estrutural de aviso de atualização.

---

## 9. Manutenção e consistência

### M-01 — Unificar regras de modalidades

`src/domain/rules.ts` mantém `MODALIDADES` e `RULES` com dados equivalentes.

**Correção**

- Escolher uma única fonte de verdade.
- Derivar os formatos auxiliares a partir da tabela canônica.
- Não manter manualmente duas definições de universo, dezenas sorteadas e limites de aposta.
- Criar teste de consistência temporário durante a migração.

### M-02 — Corrigir limite superior do RNG

Em `src/domain/sampling.ts`, `1 - Number.MIN_VALUE` pode ser arredondado para `1` por precisão de ponto flutuante.

**Correção**

- Usar limite superior representável menor que 1, como `1 - Number.EPSILON`, ou uma função equivalente testada.
- Validar que a saída do RNG está em `[0, 1)`.
- Testar RNG que retorna exatamente 0, valor próximo de 1, 1 e valores fora do intervalo.
- Não alterar a distribuição do PRNG sem teste de regressão.

### M-03 — Revisar o helper legado de frequência

`frequenciaPonderada()` retorna pesos apenas para dezenas presentes no array de entrada. Isso não inclui explicitamente dezenas com frequência zero.

**Correção**

- Se a função permanecer em uso, receber o universo completo e produzir um peso para cada dezena.
- Caso esteja obsoleta, remover após confirmar que não há consumidores.
- Evitar duas implementações de E1 com contratos diferentes.

### M-04 — Melhorar integridade do histórico local

`src/ui/history.ts` valida apenas tipos superficiais.

**Correção**

- Validar modalidade permitida, faixa, inteiros, unicidade e tamanho do jogo.
- Limitar tamanho do array antes de renderizar.
- Manter tratamento seguro de JSON corrompido e `localStorage` indisponível.

---

## 10. Ordem recomendada de execução

### Fase 1 — Corrigir geração (bloqueador)
1. G-01 pool versus tamanho da aposta.
2. G-02 habilitação do botão.
3. G-03 “Marcar todos”.
4. G-04 isolamento do modo rápido e avançado.
5. G-05 estratégia histórica do gerador rápido.
6. Criar testes unitários da resolução do pool.
7. Criar e2e que confirme jogos efetivamente renderizados.

**Não avançar enquanto todos os cenários de geração das quatro modalidades não passarem.**

### Fase 2 — Corrigir integridade do gerador
1. G-06 fallback de E4 com pool parcial.
2. G-07 preservação dos metadados de fallback.
3. G-08 transparência quando cair para E0.
4. Verificar capacidade combinatória antes de gerar lote.

### Fase 3 — Cálculos e estratégias
1. C-01 semântica de E2.
2. C-02 validação de beta e pesos.
3. C-05 probabilidade da Lotomania incluindo 0 acertos.
4. C-06/C-07 validação e precisão da combinatória.
5. C-08/C-09/C-10 correções estatísticas.
6. C-11 desempenho da página de validação.

### Fase 4 — Dados e robustez
1. D-01 atualizar históricos e workflow.
2. D-02 validar schema e conteúdo.
3. D-03 garantir ordenação.
4. M-01 a M-04 manutenção.

### Fase 5 — Regressão completa
Executar:

```bash
npm run check
npx tsc --noEmit
npm run test:unit -- --coverage
npm run build
npm run test:e2e
npm run data:check
```

Se o e2e depender de servidor preview, iniciar o preview conforme `playwright.config.ts` e aguardar o servidor ficar pronto.

---

## 11. Critérios finais de aceite

A correção só pode ser considerada concluída quando:

- [ ] O gerador rápido gera sem depender de seleção manual anterior.
- [ ] O gerador rápido usa uma estratégia histórica explicitamente definida.
- [ ] O gerador avançado gera sem seleção manual quando a seleção automática está ligada.
- [ ] O gerador avançado respeita exatamente o pool manual quando selecionado.
- [ ] Pool de 60 dezenas na Mega-Sena não é confundido com aposta de 60 dezenas.
- [ ] “Marcar todos” marca o universo inteiro e não bloqueia o botão.
- [ ] Mega-Sena gera 6 dezenas por jogo.
- [ ] Lotofácil gera 15 dezenas por jogo.
- [ ] Quina gera 5 dezenas por jogo.
- [ ] Lotomania gera 50 dezenas por jogo, usando universo 0–99.
- [ ] Lotes não contêm jogos duplicados quando existem combinações suficientes.
- [ ] Se não houver combinações distintas suficientes, a mensagem explica o motivo.
- [ ] Fallbacks são informados e registrados corretamente nos metadados.
- [ ] E1/E2 têm semântica consistente entre interface, domínio, testes e documentação.
- [ ] Probabilidade de prêmio máximo da Lotomania considera 20 ou 0 acertos.
- [ ] Testes estatísticos não usam p-valores Monte Carlo artificiais.
- [ ] Nenhum cálculo estatístico retorna `NaN`/`Infinity` sem tratamento.
- [ ] Os históricos estão atualizados e validados.
- [ ] Unit tests, TypeScript, build, data check e e2e passam.

---

## 12. Orientações para a IA que vai executar as correções

Atue como engenheiro de software sênior com experiência em TypeScript, arquitetura de domínio, algoritmos de amostragem, estatística aplicada e testes automatizados.

1. Leia o código atual antes de editar.
2. Use este documento como plano, mas confirme cada diagnóstico no código presente.
3. Não aplique mudanças em massa nem reescreva módulos inteiros.
4. Não remova fórmulas ou estratégias sem provar que estão obsoletas ou incorretas.
5. Não invente ganho estatístico ou promessa de previsão.
6. Não transforme o gerador histórico em sorteador uniforme por conveniência.
7. Separe regras de aposta, pool de candidatas e quantidade de jogos.
8. Faça uma alteração por etapa e rode os testes relacionados imediatamente.
9. Atualize testes e documentação junto com a implementação.
10. Ao concluir, apresente:
    - arquivos alterados;
    - causa raiz de cada bug;
    - decisões técnicas tomadas;
    - testes executados e resultados reais;
    - limitações que ainda permanecerem.

**Não declare que um teste passou se ele não foi executado. Não declare que a correção está validada apenas porque o TypeScript compila.**
