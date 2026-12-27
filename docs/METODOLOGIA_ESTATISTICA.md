# Metodologia Estatística — Projeto Loteria

Documenta as fórmulas estatísticas implementadas, seus limites e o que não devem ser interpretadas.

## Modalidades suportadas

| Modalidade | Universo | Dezenas sorteadas | Min aposta | Max aposta |
|------------|----------|-------------------|------------|------------|
| Mega-Sena | 1–60 | 6 | 6 | 20 |
| Lotofácil | 1–25 | 15 | 15 | 20 |
| Quina | 1–80 | 5 | 5 | 15 |
| Lotomania | 0–99 | 20 | 50 | 50 |

## F4 — Frequência de dezenas

Contagem das ocorrências de cada dezena dentro da janela selecionada.

```text
f(d) = Σ I(d ∈ concurso_i)
```

Invariante: `Σ f(d) = T × k` (desde que todos os concursos sejam válidos e tenham k dezenas distintas).

## F5 — Atraso de uma dezena

Quantidade de concursos decorridos desde a última ocorrência dentro da janela.

- Se o último concurso da janela contém d: `atraso(d) = 0`
- Se a última ocorrência está na posição i de T registros: `atraso(d) = T - 1 - i`
- Se não apareceu: `atraso(d) = T`

## F6 — Valor-z

```text
z = (observado - esperado) / desvioPadrao
```

## F7 — Qui-quadrado ajustado (χ²)

Teste de uniformidade das dezenas com correção de população finita (amostragem sem reposição).

```text
χ²_ajustado = χ²_bruto × (U - 1) / (U - k)
```

Onde:
- U = tamanho do universo
- k = dezenas sorteadas por concurso

**Graus de liberdade:** `U - 1`

**p-valor:** aproximação assintótica via gamma incompleta superior regularizada `Q(k/2, χ²/2)`. Para dados discretos (sorteios), a aproximação pode não ser exata. Preferir p-valor Monte Carlo para janelas pequenas.

**IMPORTANTE (AUD-02):** A origem do universo (início 0 ou 1) deve ser passada explicitamente. Nunca inferir a partir do mínimo observado na amostra.

- Lotomania: universo 0–99 (início 0)
- Mega-Sena, Lotofácil, Quina: universo 1–N (início 1)

## F8 — Frequência ponderada (E1)

```text
w_i = ((f_i + 1) / (f̄ + 1))^β
```

Onde f̄ é a média teórica sobre TODO o universo: `(T × k) / U`.

## F9 — Atraso ponderado (E2)

```text
w_i = ((a_i + 1) / (ā + 1))^β
```

Onde ā é a média dos atrasos.

## J6 — Shrinkage (encolhimento de frequências)

Puxa frequências observadas em direção à média teórica quando o histórico não se distingue do acaso (teste χ² de uniformidade).

- `chi2 < df` → lambda = 0 → todas as frequências viram mu (resposta honesta / uniforme)
- `chi2 >> df` → lambda → 1 → frequências quase inalteradas (sinal real)

**IMPORTANTE (AUD-01):** O shrinkage deve ser calculado sobre o UNIVERSO COMPLETO, depois os pesos das dezenas elegíveis são selecionados. Nunca calcular estatística de uniformidade sobre um subconjunto de dezenas marcadas pelo usuário.

```text
mu = (T × k) / U
df = U - 1
chi2 = Σ (f_i - mu)² / mu
lambda = max(0, 1 - df / chi2)
fAdj_i = mu + lambda × (f_i - mu)
```

## F13 — Variância amostral da soma

```text
s² = Σ (soma_i - média)² / (T - 1)
```

Para T = 0 ou T = 1, retorna 0 como convenção de interface.

## Probabilidade hipergeométrica

```text
P(X = x) = C(K, x) × C(U - K, n - x) / C(U, n)
```

Onde:
- U = universo
- K = dezenas sorteadas
- n = dezenas apostadas
- x = acertos

Exemplo Mega-Sena: `P(6 acertos) = 1 / 50.063.860`

## Amostragem ponderada

Utiliza chaves exponenciais: `key_i = -ln(U_i) / w_i`, seleciona as k menores chaves.

Garante: pesos positivos, sem reposição, números únicos, tamanho exato, ordenação final, determinismo com seed.

## Responsabilidade estatística

- Taxa de aceitação é métrica operacional (jogos aceitos ÷ tentativas), NÃO probabilidade de premiação.
- Estratégias ponderadas alteram a distribuição interna de seleção, mas NÃO aumentam a probabilidade intrínseca de uma combinação ser sorteada.
- Filtros restringem o conjunto de jogos apresentados, mas NÃO aumentam a probabilidade de premiação.
- E0 uniforme não deve ser forçado a utilizar frequência histórica.
