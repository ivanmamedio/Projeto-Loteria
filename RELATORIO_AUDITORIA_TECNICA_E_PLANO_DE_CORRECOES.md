# Auditoria técnica e plano de correções — Projeto Loteria

**Projeto analisado:** `Projeto-Loteria`  
**Data da auditoria:** 19/12/2026  
**Base:** arquivo `Projeto-Loteria.zip` enviado nesta conversa  
**Escopo:** motor de geração, cálculos baseados no histórico, estatística/probabilidade, ETL, atualização automática, publicação no GitHub Pages, carregamento/cache de dados, testes e confiabilidade.

> **Natureza deste documento:** auditoria estática do código e dos dados presentes no ZIP, com pesquisa externa pontual sobre as fontes de resultados. Este relatório especifica as correções; ele não altera automaticamente o repositório original. As instruções abaixo devem ser executadas em branches pequenas, com testes e revisão dos diffs.

---

## 1. Resumo executivo

O projeto tem uma arquitetura razoavelmente modular: regras de modalidade, domínio, amostragem, pesos, filtros, ETL e workflows estão separados. Há testes unitários relevantes e uma preocupação explícita com transparência estatística. **Não recomendo reescrever o projeto do zero.** O caminho correto é corrigir a cadeia de dados e fechar lacunas de validação antes de otimizar o algoritmo.

Entretanto, a auditoria encontrou problemas reais, inclusive um bloqueador no processo de atualização automática. O principal risco não é apenas o site ficar sem dados novos: é o pipeline poder aparentar sucesso sem ter baixado nada, enquanto as verificações de CI/deploy aceitam dados desatualizados.

### Achados prioritários

| ID | Prioridade | Área | Achado | Consequência |
|---|---|---|---|---|
| DATA-01 | **P0** | Atualização | O workflow executa `npm run data:download` sem `--yes`, mas o script solicita confirmação interativa por padrão. | O job automatizado pode cancelar, bloquear ou não realizar o download. |
| DATA-02 | **P0** | Atualização | A falha do download é convertida em saída bem-sucedida pelo bloco `if/else` do workflow. | A automação pode continuar verde mesmo sem atualizar os arquivos. |
| DATA-03 | **P0** | Caminhos | O ETL trabalha em `data/raw/`, enquanto a página `/dados/` entrega `public/data/raw/`. O workflow não sincroniza/publica `public/data/raw/`. | Os CSVs disponíveis para download podem ficar antigos mesmo após atualizar o JSON. |
| DATA-04 | **P0** | Integridade | `etl/import.ts` pode ignorar linhas inválidas silenciosamente e validar apenas as dezenas; não exige cobertura completa nem consistência de concurso/data antes de gravar. | Histórico incompleto ou corrompido pode virar JSON publicado. |
| DATA-05 | **P0** | CI/deploy | `data:check` é não bloqueante tanto no CI quanto no deploy. | JSON inválido pode chegar à publicação. |
| DATA-06 | **P1** | Frescor | O `updatedAt` dos JSONs é gerado pelo import local, não comprova quando a fonte foi atualizada. Os arquivos do ZIP têm importação em 19/12, mas os últimos concursos são de 19–27/11. | A interface/metadados podem sugerir atualização recente sem que o histórico esteja atualizado. |
| DATA-07 | **P1** | Fonte | O download usa apenas LotoAgora. O comentário menciona API CAIXA, mas não existe consulta de segunda fonte no downloader nem no `etl/check.ts`. | Não há reconciliação independente do último concurso. |
| DATA-08 | **P1** | Publicação | Os CSVs em `data/raw/` e `public/data/raw/` têm hashes diferentes. | Existem duas cópias divergentes da mesma base. |
| LOAD-01 | **P1** | Carregamento | `src/ui/index-script.ts` chama `loadData(dataUrl)` sem passar a modalidade. | A validação específica por modalidade não é executada no fluxo principal. |
| LOAD-02 | **P1** | Carregamento | `validateConcurso()` fixa seis dezenas, mesmo recebendo uma regra; isso rejeitaria Lotofácil, Quina e Lotomania caso a modalidade fosse passada. | O validador não é realmente genérico. |
| LOAD-03 | **P1** | Carregamento | O carregador aceita JSON genérico sem `concursos`, e permite ausência de `schemaVersion`. | Um payload inesperado pode ser tratado como carregamento bem-sucedido. |
| GEN-01 | **P1** | Geração | O histórico é encaminhado corretamente pelo wrapper da UI em `opcoes.concursos`, mas essa ligação é indireta e fácil de quebrar; não há validação do histórico antes do cálculo. | A geração pode usar histórico ausente/inválido sem erro explícito. |
| STAT-01 | **P1** | Estatística | A correção de população finita de `quiQuadrado()` usa `N/(N-k)`. Para normalizar a esperança do Pearson para `N-1` graus de liberdade, o fator derivado é `(N-1)/(N-k)`. | Estatística e p-valor ficam sistematicamente inflados pelo fator `N/(N-1)`. |
| STAT-02 | **P1** | Calibração | `runCalibration()` retorna `ece: 0`, `bins: 0` e `resultados: []` como placeholders. | A interface/API pode comunicar uma calibração perfeita ou calculada quando a ECE não foi calculada. |
| STAT-03 | **P1** | Interpretação | O código chama o p-valor de qui-quadrado de “exato”, mas a exatidão é apenas da função gama para a distribuição qui-quadrado aproximada; não é um teste exato da distribuição finita do sorteio. | Documentação estatística excessivamente forte. |
| GEN-02 | **P2** | Geração | `capacidadeCombinatoria(pool.length, tamanho)` em E4 trata a quantidade de jogos candidatos como se fosse um conjunto de dezenas. | Metadado/fallback de capacidade pode ser incorreto. |
| RNG-01 | **P2** | Aleatoriedade | `1 - Number.MIN_VALUE` arredonda para `1` em `Number` IEEE-754. | O clamp de RNG não garante o intervalo aberto pretendido. |
| SIM-01 | **P2** | Simulador | `src/pages/simulador.astro` mantém implementação própria de frequência, atraso e amostragem. | Pode divergir do motor principal ao longo do tempo. |
| TEST-01 | **P1** | Qualidade | A auditoria não conseguiu concluir `npm ci` dentro do limite de execução disponível; portanto não foi possível certificar o estado da suíte, TypeScript, lint e E2E. | É necessário executar a validação completa em ambiente Node compatível antes de considerar o projeto aprovado. |

---

## 2. Como o motor atual usa o histórico

### 2.1 Fluxo confirmado no código

No fluxo principal de geração:

1. `src/ui/index-script.ts` monta a URL `data/<modalidade>.json`.
2. Carrega o JSON e transforma `concursos` em uma matriz de dezenas.
3. A função `generate()` inclui esse histórico em `opcoes.concursos`.
4. `src/domain/generate-modules/options.ts`, em `extractConcursos()`, extrai os concursos.
5. `src/domain/generate-modules/index.ts` aplica `ultimosN(concursos, janelaFinal)`.
6. `calculateWeights()` calcula frequência e atraso sobre essa janela.
7. E1 usa `frequencyWeights()`; E2 usa `atrasoWeights()`; padrões adicionais só entram quando a opção correspondente é ativada.
8. `sampleWeighted()` usa os pesos para selecionar dezenas sem reposição.

Portanto, **o histórico chega ao motor principal e é usado por E1/E2**. O gerador rápido seleciona E1. O gerador avançado usa a estratégia selecionada.

### 2.2 O que está matematicamente coerente

- A frequência histórica é contada por dezena dentro dos concursos recebidos.
- O atraso é calculado percorrendo o histórico de trás para frente; isso está correto se os concursos estiverem em ordem crescente, do mais antigo para o mais recente.
- A fórmula E1 implementada é, essencialmente, `((frequência + 1) / (frequência_média_teórica + 1)) ** beta`.
- A fórmula E2 implementada é, essencialmente, `((atraso + 1) / (atraso_médio + 1)) ** beta`.
- A amostragem ponderada sem reposição via chaves exponenciais (`-ln(U)/peso`) é um método conhecido e apropriado para selecionar `k` itens sem reposição com pesos positivos.
- O modo E0 mantém pesos iguais e, portanto, representa a referência uniforme no conjunto de dezenas selecionado.

### 2.3 Limites importantes

Essas estratégias **não estimam uma vantagem real no próximo sorteio**. Em sorteios independentes e justos, a probabilidade de cada dezena em cada novo concurso continua determinada pelas regras da modalidade, e todas as combinações válidas de mesmo tamanho têm a mesma probabilidade. E1/E2 mudam a distribuição de seleção do gerador; não mudam as probabilidades oficiais do sorteio.

A documentação e a interface devem deixar explícito que:

- “mais frequente” significa mais frequente no recorte histórico selecionado;
- “mais atrasada” significa maior intervalo desde a última ocorrência observada;
- nenhum dos dois conceitos significa “mais provável no próximo concurso”;
- pesos e filtros são critérios de organização/seleção, não previsão.

### 2.4 Correções necessárias no fluxo de histórico

**GEN-01 — Validar antes de calcular**

Antes de enviar o histórico ao motor, validar:

- modalidade correspondente ao arquivo;
- array não vazio;
- concurso inteiro, positivo e único;
- sequência de concursos contígua quando a fonte promete histórico integral;
- data ISO válida e cronologia coerente;
- quantidade correta de dezenas por modalidade;
- dezenas inteiras, únicas, ordenadas e dentro do universo;
- ausência de `null`, `undefined`, `NaN` e valores coercíveis indevidamente.

Se a validação falhar, interromper a geração e mostrar mensagem clara. Não substituir silenciosamente histórico inválido por pesos uniformes.

**GEN-02 — Tornar a dependência explícita**

Adicionar `concursos` ao contrato `GameRequest` (ou criar um objeto `HistoricalDataset` versionado e tipado). Evitar que dados essenciais fiquem escondidos dentro de `opcoes`, que deve guardar parâmetros de estratégia, não a base de dados inteira.

Exemplo de direção de API:

```ts
interface GameRequest {
  modalidade: ModalidadeId;
  dezenasMarcadas: readonly number[];
  quantidade?: number;
  tamanhoAposta?: number;
  opcoes?: GenerationOptions;
  historico: HistoricalDataset;
}
```

Se for necessário preservar compatibilidade com consumidores existentes, introduzir a nova propriedade como opcional durante uma versão de transição, registrar aviso quando ausente e migrar os chamadores em seguida.

**GEN-03 — Informar a janela realmente utilizada**

A UI deve apresentar no resultado:

- modalidade;
- número do último concurso utilizado;
- data do último concurso utilizado;
- quantidade de concursos da janela;
- janela escolhida;
- estratégia aplicada;
- seed;
- se houve fallback;
- se o motor precisou operar sem histórico.

Não apresentar apenas o tamanho nominal da janela quando o histórico disponível é menor.

---

## 3. Correções matemáticas e estatísticas

### STAT-01 — Corrigir a normalização do qui-quadrado

Arquivo: `src/domain/stats.ts`, função `quiQuadrado()`.

O código calcula o Pearson bruto e aplica:

```ts
const fatorCorrecao = universo / (universo - k);
const chi2 = chi2Bruto * fatorCorrecao;
```

Sob o modelo de cada concurso selecionar exatamente `k` dezenas de um universo `N`, a esperança do Pearson bruto é `N-k`. Para normalizar a esperança para `N-1`, o fator correspondente é:

```ts
const fatorCorrecao = (universo - 1) / (universo - k);
```

A alteração deve vir acompanhada de teste por simulação Monte Carlo para as quatro modalidades, comparando a média empírica do estatístico ajustado com os graus de liberdade esperados. Não corrigir apenas a fórmula sem registrar a hipótese estatística e o comportamento observado.

Também validar parâmetros de entrada: `universo` inteiro positivo, histórico não vazio, sorteios com mesmo tamanho, `0 < k < universo` e dezenas dentro do universo. Hoje, dados vazios ou inconsistentes podem produzir valores sem significado ou `NaN`.

### STAT-02 — Não inventar ECE

Arquivo: `src/domain/generate-modules/calibration.ts`.

Atualmente:

```ts
const ece = 0;
return { bins: 0, resultados: [], brierScore, ece, ... };
```

Isso é um placeholder, não uma métrica. Escolher uma das opções:

1. Implementar ECE com bins de probabilidade, contagem por bin, confiança média, frequência observada e ponderação pelo número de observações; ou
2. Representar ECE como não calculada (`null`/campo opcional), removendo `bins` e `resultados` falsos.

Não retornar `0` para representar “não calculado”. ECE zero normalmente sugere calibração perfeita.

### STAT-03 — Corrigir nomenclatura do p-valor

A função `pValorChiQuadradoExato()` avalia numericamente a cauda da distribuição qui-quadrado por meio da gama incompleta. Isso não torna o teste inteiro exato para a distribuição discreta dos resultados lotéricos.

Renomear para algo como `pValorQuiQuadrado()` e documentar:

- estatística de Pearson ajustada;
- graus de liberdade;
- distribuição assintótica utilizada;
- hipóteses e limitações;
- quando uma simulação Monte Carlo seria preferível.

### STAT-04 — Testes de referência estatística

Adicionar testes determinísticos para:

- frequência de cada dezena em histórico artificial conhecido;
- atraso zero quando a dezena aparece no último concurso;
- atraso `N` quando nunca apareceu;
- janela `N` menor, igual e maior que o histórico;
- E1 com beta 1 e frequências acima/abaixo da média;
- E2 com beta 1 e atrasos acima/abaixo da média;
- E0 produzindo pesos iguais;
- p-valor em casos de referência (cauda próxima de 0, 0.5 e 1);
- qui-quadrado ajustado comparado com simulação Monte Carlo;
- soma e variância teórica das dezenas sorteadas sem reposição.

Evitar testes que apenas repetem a implementação. Usar casos calculados independentemente ou fixtures com resultados de referência.

---

## 4. Pipeline de dados: correções P0

### DATA-01 — Corrigir execução não interativa

Arquivo: `.github/workflows/update-data.yml`.

Hoje o workflow chama:

```yaml
if npm run data:download; then
```

Mas `etl/download-csvs.js` pergunta confirmação se `--yes` não foi fornecido. O workflow deve chamar explicitamente:

```yaml
if npm run data:download -- --yes; then
```

Além disso, o script deve detectar execução sem TTY. Recomendação:

- em CI (`CI=true`) operar sem perguntas;
- em terminal interativo local manter confirmação;
- se não houver TTY e não houver `--yes`, falhar com mensagem explícita, em vez de aguardar indefinidamente ou cancelar com código zero.

### DATA-02 — Não mascarar falha do download

O bloco atual grava `success=false`, mas o `echo` do `else` encerra o step com código zero. Depois, os passos condicionais são ignorados e o job pode terminar verde se o teste de idade não falhar.

Corrigir para propagar falha:

```yaml
- name: Baixar CSVs atualizados
  run: npm run data:download -- --yes
```

Ou, se for necessário manter outputs, executar `exit 1` quando o download falhar. O estado “download falhou” nunca pode ser convertido em sucesso.

### DATA-03 — Unificar a fonte dos CSVs

Atualmente:

- downloader: `data/raw/`;
- importer: `data/raw/`;
- links públicos da página `/dados/`: `public/data/raw/`;
- workflow: faz `git add data/raw/ public/data/`, mas não atualiza `public/data/raw/`.

No ZIP, os CSVs das duas pastas possuem hashes diferentes. Isso confirma que não são cópias idênticas.

Escolher uma única fonte canônica. Recomendação:

- fonte de trabalho versionada: `data/raw/`;
- artefato público para download: copiar/sincronizar de forma determinística para `public/data/raw/` durante o ETL;
- gerar CSV e JSON a partir do mesmo conjunto validado;
- validar igualdade por hash entre `data/raw/*.csv` e `public/data/raw/*.csv` antes de publicar.

Alternativa ainda mais simples: usar `public/data/raw/` como diretório canônico tanto no downloader quanto no importer. Escolher apenas uma arquitetura e remover duplicidade; não manter dois arquivos com o mesmo nome sem validação de sincronização.

### DATA-04 — Fazer ETL transacional e estrito

Arquivos: `etl/download-csvs.js` e `etl/import.ts`.

O downloader hoje valida apenas:

- resposta HTTP;
- conteúdo não vazio;
- cabeçalho contendo `concurso` e `data`;
- presença do delimitador `;`.

Isso não prova que as linhas sejam válidas. O importer, por sua vez, usa `continue` para ignorar registros incompletos e pode produzir um histórico parcial sem falhar.

Implementar o processo em duas fases:

**Fase A — staging**

1. Baixar os quatro CSVs para diretório temporário.
2. Validar status HTTP, tamanho mínimo/máximo, tipo de conteúdo esperado, cabeçalho, delimitador e codificação.
3. Fazer parse completo do CSV com parser robusto (PapaParse já está no projeto) ou parser próprio devidamente testado.
4. Validar cada registro: concurso, data, dezenas e colunas obrigatórias.
5. Validar continuidade, duplicatas e ordenação.
6. Validar que o último concurso não regrediu em relação ao arquivo atual.
7. Rejeitar arquivo vazio, truncado ou com queda inesperada de quantidade de registros.

**Fase B — commit local dos dados**

1. Gerar os quatro JSONs em diretório temporário.
2. Executar a validação completa nos quatro.
3. Só então substituir os arquivos de produção.
4. Sincronizar os CSVs públicos.
5. Gravar metadados de origem e horário de consulta.

Se uma modalidade falhar, não publicar metade do lote. O pipeline deve preservar a última base íntegra.

### DATA-05 — Validar integridade de ponta a ponta

`validarHistorico()` valida o tamanho e as dezenas, mas não valida concurso/data. A checagem completa deve ser centralizada e reutilizada por:

- importer;
- `etl/check.ts`;
- carregador do navegador;
- testes.

Não manter três implementações divergentes das regras de histórico.

### DATA-06 — CI e deploy devem bloquear dados inválidos

Nos workflows `.github/workflows/ci.yml` e `.github/workflows/deploy.yml`, substituir a validação não bloqueante:

```yaml
run: npm run data:check || echo "Dados desatualizados..."
```

por:

```yaml
run: npm run data:check
```

Separar duas categorias:

- **integridade:** erro bloqueante sempre;
- **frescor:** alerta ou falha conforme uma política explícita de atualização e calendário de sorteios.

Não usar uma única verificação de idade fixa para confundir ausência de sorteio programado com falha de importação.

---

## 5. Atualização confiável e fonte dos resultados

### 5.1 Arquitetura recomendada

A fonte primária de compilação atual é LotoAgora. O próprio site descreve os arquivos como compilação de resultados da CAIXA e avisa que a importação pode atrasar. A página de downloads informa o último concurso por modalidade e a data de importação, que são conceitos diferentes.

Recomendação operacional:

1. **Fonte de atualização integral:** continuar usando os arquivos completos CSV do LotoAgora, desde que a licença/atribuição seja respeitada e a estrutura seja validada.
2. **Fonte independente de conferência:** consultar o último concurso publicado no endpoint público utilizado pelo portal CAIXA (`servicebus2.caixa.gov.br/portaldeloterias/api/{codigo}`) para comparar número, data e dezenas.
3. Se houver diferença, buscar os concursos faltantes individualmente quando o endpoint permitir; não substituir o histórico válido por uma resposta parcial.
4. Se o endpoint estiver indisponível, manter a última versão íntegra, registrar a falha e abrir alerta.
5. Não fazer chamadas à CAIXA no navegador do usuário; centralizar chamadas no GitHub Actions para evitar CORS, exposição de lógica e inconsistência entre clientes.

**Nota de fonte:** o endpoint de resultados é tratado por implementações públicas como endpoint interno/não documentado do portal, não como API formal com contrato estável. Isolar URL, códigos e parser num adaptador. Não depender de um único host (`servicebus2`/`servicebus3`) sem fallback e testes.

### 5.2 Frequência e política de atualização

Manter duas execuções diárias é razoável como ponto de partida, mas não garante atualização imediata: GitHub Actions pode atrasar cron jobs e a fonte pode publicar depois do horário esperado.

Configurar:

- cron pós-sorteio em horário de Brasília, convertido corretamente para UTC;
- segunda tentativa algumas horas depois;
- botão `workflow_dispatch` para execução manual;
- verificação de último concurso por modalidade;
- alerta quando a fonte externa avança e o repositório não;
- alerta separado quando não há novo concurso porque não houve sorteio;
- resumo do workflow com último concurso, data, horário de consulta e fonte para cada modalidade.

Meta operacional recomendada: atualizar em até 1–3 horas após a fonte publicar o resultado, com tentativas posteriores. Isso é um SLA interno, não uma garantia da CAIXA ou do GitHub.

### 5.3 Metadados corretos

Não usar um único `updatedAt` para representar coisas diferentes. Adotar, por exemplo:

```json
{
  "schemaVersion": 2,
  "modalidade": "mega-sena",
  "source": "LotoAgora; resultados atribuídos à CAIXA",
  "sourceUrl": "https://lotoagora.com.br/downloads/mega-sena/",
  "sourceFetchedAt": "2026-12-19T...Z",
  "generatedAt": "2026-12-19T...Z",
  "ultimoConcurso": 3091,
  "ultimaData": "2026-11-26",
  "concursos": []
}
```

Os valores acima são ilustrativos de formato, não uma declaração de atualização real. `sourceFetchedAt` só pode ser preenchido quando a consulta à fonte realmente ocorreu; `generatedAt` é o horário em que o JSON foi produzido; `ultimaData` é a data do sorteio.

A interface `/dados/` deve exibir explicitamente:

- último concurso incluído;
- data do último sorteio;
- data/hora da última consulta à fonte;
- status de integridade;
- status de frescor (atualizado, aguardando publicação, desatualizado ou fonte indisponível).

Não declarar “dados atualizados hoje” apenas porque o JSON foi regravado hoje.

---

## 6. Carregamento, schema e cache PWA

### LOAD-01/02 — Corrigir `load-data.ts`

Em `src/ui/index-script.ts`, alterar a chamada para passar a modalidade:

```ts
const loadResult = await loadData(dataUrl, mod);
```

Em `src/ui/load-data.ts`, eliminar o tamanho fixo 6. Usar diretamente a regra da modalidade:

```ts
const rule = RULES[modalidade];
if (dezenas.length !== rule.drawSize) return erro;
```

Validar também `min`, `max`, ordenação estrita, duplicatas, data e sequência de concursos. Atualmente `validateConcurso()` fixa seis dezenas, e a validação posterior de outras modalidades não consegue corrigir a rejeição inicial.

### LOAD-03 — Schema rígido

- Exigir objeto raiz.
- Exigir `schemaVersion` suportada para os novos arquivos.
- Exigir `modalidade` igual à modalidade solicitada.
- Exigir `concursos` como array não vazio.
- Validar metadados e tipos.
- Rejeitar arquivo de uma modalidade servido na URL de outra.
- Implementar migração explícita para schema antigo, se necessária; não aceitar qualquer objeto JSON genérico no carregador de históricos.

Criar testes por modalidade com o tamanho correto (6, 15, 5, 20) e testes de payload malformado.

### PWA — Cache de dados

`astro.config.mjs` usa `NetworkFirst` com timeout de 3 segundos e cache de até 24 horas. Esse comportamento é útil offline, mas permite que o navegador use um histórico antigo quando a rede demora.

Manter o modo offline, mas:

1. Expor no JSON a versão/hash do dataset e `generatedAt`.
2. Mostrar quando o navegador está usando cópia em cache.
3. Após carregar, exibir o `ultimoConcurso` real do dataset; nunca inferir frescor pelo cache.
4. Permitir uma ação “Tentar atualizar dados agora”.
5. Testar atualização após deploy, cache antigo e modo offline.
6. Considerar `NetworkFirst` com timeout um pouco maior se a experiência real mostrar fallback excessivo; não aumentar sem medir.

---

## 7. Motor de geração: ajustes e proteções

### GEN-04 — Validar pesos antes da amostragem

Em `calculateWeights()` e `sampleWeighted()`:

- pesos devem ser finitos e não negativos;
- pelo menos `k` pesos devem ser estritamente positivos;
- rejeitar override com tamanho incompatível ou chaves desconhecidas;
- não converter silenciosamente valor inválido em zero ou peso neutro sem aviso;
- testar pesos extremos e beta alto.

O helper atual `toNumberArray()` pode converter entradas malformadas em `NaN` ou zeros, e alguns caminhos podem manter peso padrão sem que o usuário saiba.

### GEN-05 — Corrigir clamp do RNG

Em `src/domain/sampling.ts`:

```ts
if (u >= 1) return 1 - Number.EPSILON;
```

`1 - Number.MIN_VALUE` não é representável como o número imediatamente anterior a 1 em precisão dupla e pode resultar em `1`. Validar também `Number.isFinite(u)` e lançar erro para RNG que retorne valor fora de `[0, 1)`.

### GEN-06 — Capacidade do E4

Em `src/domain/generate-modules/index.ts`, `pool` contém jogos candidatos completos. Portanto, `pool.length` já é o número de candidatos distintos disponíveis. O cálculo `C(pool.length, tamanho)` interpreta incorretamente o número de candidatos como um universo de dezenas.

Substituir a condição por validação coerente com o contrato de `diversifyWithSA()`:

- `pool.length >= q` para selecionar `q` jogos;
- validar explicitamente se o algoritmo de diversificação retorna exatamente `q` jogos;
- se retornar menos, registrar fallback real e tentar a estratégia de contingência;
- remover metadados que afirmem capacidade combinatória de uma entidade diferente.

### GEN-07 — IDs e timestamps

Os jogos gerados usam `new Date().toISOString()` dentro de cada iteração do `map`, criando timestamps ligeiramente diferentes e IDs dependentes de relógio. Criar `generatedAt` uma vez por lote e compor IDs determinísticos com seed + índice, ou UUID apropriado se a persistência exigir unicidade.

### GEN-08 — Geração na thread principal

`src/ui/index-script.ts` informa que usa a thread principal, apesar de existir `src/workers/generate.worker.ts`. Para janelas grandes, E4 e pools extensos podem congelar a interface. Integrar o worker de verdade ou remover código morto e planejar a migração; não manter duas implementações de transporte com contratos divergentes.

---

## 8. Simulador e duplicação de lógica

`src/pages/simulador.astro` implementa localmente `frequenciaDezenas`, `atrasoAcumulado`, `sampleWeighted` e cálculo de pesos. O motor principal possui implementações próprias em `src/domain/`.

Isso cria duas fontes de verdade. Uma correção no algoritmo principal pode não chegar ao backtest, e o backtest pode passar a validar uma regra diferente daquela usada pelo gerador.

Ação:

- extrair funções puras reutilizáveis para o domínio;
- o simulador deve chamar o mesmo módulo de pesos e amostragem;
- manter apenas a lógica específica do walk-forward no simulador;
- adicionar teste que, com histórico, janela, seed e estratégia idênticos, prove equivalência do peso e da amostragem entre motor e simulador.

O backtest deve respeitar o princípio temporal: para prever o concurso `t`, usar apenas concursos anteriores a `t`. A implementação atual faz `historicoCompleto.slice(..., t)`, o que é a direção correta; preservar isso e criar teste explícito anti-leakage.

---

## 9. Testes obrigatórios e critérios de aceite

### 9.1 ETL e atualização

- Download com `--yes` não solicita input.
- Download sem TTY e sem `--yes` falha claramente.
- HTTP 404/403/429/500, timeout e conteúdo HTML são tratados corretamente.
- Uma fonte indisponível não sobrescreve os CSVs válidos existentes.
- CSV com cabeçalho errado, linha truncada, concurso duplicado, lacuna, data inválida ou dezena fora da faixa falha.
- Importação de quatro modalidades é atômica.
- JSON e CSV públicos correspondem à mesma versão.
- Último concurso nunca regride sem uma operação de correção explicitamente autorizada.
- Comparação com segunda fonte detecta divergência em número, data ou dezenas.
- CI falha para dados estruturalmente inválidos.
- Falha de download deixa o workflow vermelho e gera alerta.
- Deploy só ocorre depois da validação integral.

### 9.2 Histórico e carregador

Fixtures válidas para:

| Modalidade | Universo | Dezenas sorteadas por concurso |
|---|---:|---:|
| Mega-Sena | 1–60 | 6 |
| Lotofácil | 1–25 | 15 |
| Quina | 1–80 | 5 |
| Lotomania | 0–99 | 20 |

Testar arquivo trocado de modalidade, schema desconhecido, concurso duplicado, lacuna, data impossível, dezenas repetidas, ordem incorreta e arrays vazios.

### 9.3 Geração

Para cada modalidade:

- gerar 1 e 10 jogos;
- verificar tamanho e faixa;
- verificar ausência de duplicatas dentro do jogo;
- verificar jogos distintos quando solicitado;
- verificar pool completo e pool parcial;
- verificar E0, E1, E2, E3, E4 e combinado;
- testar filtros impossíveis e fallback;
- verificar que a seed reproduz exatamente o mesmo resultado;
- verificar que o histórico realmente altera os pesos de E1/E2;
- verificar que o modo sem histórico é comunicado, não confundido com cálculo histórico.

### 9.4 Estatística

- usar dados sintéticos com resposta conhecida;
- testar o ajuste de qui-quadrado via simulação;
- comparar a função gama com tabela de referência;
- confirmar que ECE não retorna zero quando não foi calculada;
- testar backtest sem vazamento temporal.

### 9.5 E2E

Os testes Playwright devem confirmar resultado visível, não apenas botão habilitado. Para cada modalidade, validar que os jogos renderizados têm o tamanho esperado e dezenas válidas. Adicionar cenários de erro de rede, JSON inválido, cache offline e atualização de dataset.

---

## 10. Ordem de execução recomendada

### Fase 1 — Corrigir o que pode impedir atualização ou publicar dados ruins (P0)

1. Corrigir `--yes` no workflow.
2. Propagar falhas do downloader com exit code não zero.
3. Unificar `data/raw` e `public/data/raw`.
4. Tornar o ETL estrito e transacional.
5. Tornar `data:check` bloqueante para integridade no CI/deploy.
6. Criar comparação com segunda fonte e alerta real de divergência.
7. Corrigir metadados de data de consulta versus data do último sorteio.

**Critério para avançar:** pipeline executado manualmente com sucesso, quatro modalidades verificadas, JSON/CSV coerentes e deploy gerado apenas depois de validação.

### Fase 2 — Corrigir o contrato e a validação do histórico (P1)

1. Corrigir `loadData(url, modalidade)` em todos os chamadores.
2. Corrigir `validateConcurso()` para usar as regras da modalidade.
3. Exigir schema versionado.
4. Validar o histórico antes da geração.
5. Mover `concursos` para propriedade explícita do contrato de geração.
6. Exibir metadados do histórico realmente usado.

**Critério para avançar:** nenhuma modalidade aceita dados de outra; nenhum JSON inválido chega ao motor.

### Fase 3 — Corrigir estatística e transparência (P1)

1. Corrigir e testar o fator do qui-quadrado.
2. Corrigir/remover ECE placeholder.
3. Corrigir nomenclatura “p-valor exato”.
4. Criar testes de referência e Monte Carlo.
5. Atualizar textos do site para distinguir estatística descritiva de previsão.

**Critério para avançar:** fórmulas documentadas, testes independentes e nenhuma métrica placeholder apresentada como resultado.

### Fase 4 — Robustez, desempenho e manutenção (P2)

1. Corrigir clamp de RNG.
2. Corrigir capacidade E4.
3. Unificar motor e simulador.
4. Integrar worker ou remover implementação não usada.
5. Padronizar IDs/timestamps e logs.
6. Melhorar cache PWA e indicadores de frescor.

---

## 11. Comandos de validação para o agente de código

Executar com Node compatível com `package.json` (`>=22`; usar uma versão LTS atual que satisfaça todas as dependências do lockfile):

```bash
npm ci
npm run check
npx tsc --noEmit
npm run test:unit -- --coverage
npm run data:check
npm run build
npm run test:e2e
```

Depois executar o pipeline de atualização em modo manual controlado:

```bash
npm run data:download -- --yes
npm run data:import
npm run data:check
```

Não rodar a atualização real e fazer commit automaticamente sem antes revisar os diffs de CSV/JSON e conferir a fonte. Não aceitar redução de histórico, regressão do último concurso ou alteração inexplicada de dezenas.

### Requisitos para qualquer PR

- uma correção por commit lógico;
- testes novos para cada bug corrigido;
- sem desabilitar testes para “fazer passar”;
- sem relaxar validação de dados para contornar falhas;
- sem remover funcionalidades existentes sem justificativa;
- documentar mudanças no schema e migração;
- anexar no PR resumo dos últimos concursos e hashes dos datasets;
- demonstrar os resultados dos comandos acima.

---

## 12. Prompt de execução para Cline/Qwen/Claude Code

Use o texto abaixo como instrução principal para o agente que fará as alterações no repositório:

> Atue como Staff/Principal Software Engineer com experiência em TypeScript, Astro, pipelines ETL, GitHub Actions, estatística aplicada e sistemas de dados confiáveis. Leia integralmente `RELATORIO_AUDITORIA_TECNICA_E_PLANO_DE_CORRECOES.md` e o repositório antes de alterar qualquer arquivo.
>
> Implemente as correções na ordem das fases 1 a 4. Não reescreva o projeto, não faça refatorações cosméticas fora do escopo e não altere regras de negócio sem evidência. Preserve a arquitetura atual sempre que possível.
>
> Prioridade máxima: consertar a atualização automática. O workflow precisa baixar sem interação, falhar com exit code diferente de zero quando qualquer fonte/download/import/validação falhar, processar os quatro históricos de forma transacional, sincronizar os CSVs publicados e impedir deploy de dados inválidos. Acrescente conferência independente do último concurso com a fonte de resultados do portal CAIXA, isolada num adaptador resiliente; trate esse endpoint como não documentado e sujeito a alteração. Nunca sobrescreva uma base íntegra com resposta parcial.
>
> Em seguida, corrija o carregador por modalidade, o schema versionado e o contrato de histórico do gerador. Garanta que o motor receba o histórico explicitamente, valide a modalidade e informe no resultado o último concurso e a janela realmente usados. Preserve a distinção entre frequência/atraso descritivos e probabilidade real de sorteio.
>
> Corrija o qui-quadrado com justificativa matemática e simulação Monte Carlo. Remova qualquer métrica placeholder que pareça resultado real, especialmente `ece: 0`. Unifique as funções estatísticas compartilhadas pelo gerador e pelo simulador. Corrija o clamp do RNG e a capacidade do E4.
>
> Para cada alteração: explique o bug, implemente a correção mínima, crie testes de regressão, execute lint, TypeScript, testes unitários, validação de dados, build e E2E. Não declare sucesso se algum comando não tiver sido executado. Se a execução for bloqueada por ambiente ou dependência, registre o comando, a saída e o impedimento.
>
> Ao final, entregue: (1) resumo do que mudou; (2) lista de arquivos alterados; (3) bugs corrigidos; (4) testes adicionados; (5) resultados reais de cada comando; (6) riscos restantes; (7) evidência de que os quatro JSONs e CSVs são consistentes; (8) evidência da última conferência com a CAIXA. Não faça push, deploy ou commit sem autorização explícita do mantenedor.

---

## 13. Evidências e ressalvas desta auditoria

### Evidências extraídas do ZIP

- `etl/download-csvs.js`: confirmação interativa por padrão e saída zero quando o usuário cancela.
- `.github/workflows/update-data.yml`: downloader chamado sem `--yes`; falha capturada sem `exit 1`; commit inclui `data/raw/` e `public/data/`, não `public/data/raw/`.
- `etl/import.ts`: diretórios de entrada/saída e parser/validação descritos neste documento.
- `etl/check.ts`: validação de estrutura, warnings e data; não faz consulta HTTP a uma segunda fonte apesar do comentário do cabeçalho.
- `.github/workflows/ci.yml` e `deploy.yml`: `data:check` configurado como não bloqueante.
- `src/ui/index-script.ts`: carregador principal chamado sem modalidade; o histórico é transformado em dezenas e encaminhado pelo wrapper dentro de `opcoes.concursos`.
- `src/ui/load-data.ts`: validação genérica fixa seis dezenas em `validateConcurso()`.
- `src/domain/generate-modules/weights.ts` e `src/domain/weights.ts`: pesos E1/E2 calculados a partir das frequências e atrasos da janela.
- `src/domain/stats.ts`: correção do qui-quadrado e cálculo do p-valor.
- `src/domain/generate-modules/calibration.ts`: ECE placeholder.
- `src/pages/simulador.astro`: lógica de frequência/atraso/amostragem duplicada.
- `astro.config.mjs`: cache `NetworkFirst` de JSON por até 24 horas.

### Estado dos dados presentes no ZIP

| Modalidade | Concursos no JSON | Último concurso | Data do último sorteio | `updatedAt` do JSON |
|---|---:|---:|---|---|
| Mega-Sena | 3.091 | 3091 | 26/11/2026 | 19/12/2026 |
| Lotofácil | 3.840 | 3840 | 27/11/2026 | 19/12/2026 |
| Quina | 7.172 | 7172 | 19/11/2026 | 19/12/2026 |
| Lotomania | 3.004 | 3004 | 27/11/2026 | 19/12/2026 |

A diferença entre `updatedAt` e a data do último sorteio demonstra por que o projeto precisa separar horário de geração/importação de frescor real dos resultados. A página pública de downloads consultada durante a auditoria apresentava a mesma cobertura para essas modalidades e alerta que importações podem atrasar.

### Limite de execução

Foi tentada a instalação limpa das dependências (`npm ci --ignore-scripts --no-audit --no-fund`) no ambiente desta auditoria, mas o comando excedeu o limite de execução disponível. Por isso, **não afirmo que lint, TypeScript, testes unitários, build ou E2E passaram**. A etapa de execução completa deve ser feita pelo agente no ambiente do projeto, registrando a saída real.

### Referências externas consultadas

- LotoAgora — central de downloads e cobertura por modalidade: https://lotoagora.com.br/downloads/
- LotoAgora — metodologia, fontes e ressalva sobre atrasos de importação: https://lotoagora.com.br/metodologia/
- LotoAgora — Mega-Sena: https://lotoagora.com.br/downloads/mega-sena/
- LotoAgora — Lotofácil: https://lotoagora.com.br/downloads/lotofacil/
- LotoAgora — Lotomania: https://lotoagora.com.br/downloads/lotomania/
- Portal de Loterias CAIXA: https://loterias.caixa.gov.br/
- Referência técnica comunitária do endpoint usado pelo portal CAIXA (não oficial/não documentada): https://servicebus2.caixa.gov.br/portaldeloterias/api/
- Manual de Produtos Loterias CAIXA, março/2026 (divulgação de resultados e possibilidade de atraso): https://www.caixa.gov.br/Downloads/loterias-manual-de-produtos/MANUAL_DE_PRODUTOS_v19.pdf

---

## 14. Parecer final

O motor principal já utiliza o histórico para ponderar E1/E2, e a estrutura matemática básica de frequência, atraso e amostragem ponderada é aproveitável. O projeto não precisa de uma reinvenção.

**O ponto que impede considerar o sistema confiável hoje é a cadeia de dados:** automação interativa, falha mascarada, diretórios duplicados, ausência de reconciliação real com segunda fonte, importação permissiva e validação não bloqueante. Em paralelo, o carregador não valida o dataset com as regras da modalidade, e há correções estatísticas importantes a fazer.

A recomendação é não investir primeiro em novos filtros, “IA” ou estratégias mais sofisticadas. Primeiro garantir que o dado é íntegro, recente, rastreável e realmente chega ao motor. Depois corrigir estatística e consolidar os testes. **“Liso do liso” aqui significa conseguir provar, com logs e testes, de onde veio cada concurso, quando foi consultado, como foi validado e exatamente como influenciou a geração.**
