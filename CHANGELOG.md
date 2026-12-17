# Changelog

Todas as mudanças notáveis neste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/),
e este projeto adere ao [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Unreleased]

### Adicionado
- Página de Metodologia completa com fórmulas F1–F13 e estratégias E0–E4
- Página de Validação Estatística com testes de aleatoriedade (Runs, KS, Ljung-Box, Autocorrelação)
- Página de Simulador Educativo com backtest walk-forward
- Página de Probabilidade com calculadora de chances por faixa de prêmio
- Página de Dados com download de CSVs e JSONs
- Service Worker (PWA) com cache offline via @vite-pwa/astro v2
- Fallback visual explícito no UI quando filtros E3/E4 relaxados
- Testes de boundary para Lotomania (0–99, rejeita 100 e -1)
- Probabilidade exibida usando hipergeométrica exata (`oneIn`) para qualquer tamanho de aposta

### Corrigido
- Lotomania: gera 50 dezenas por jogo (era 20) e valida faixa 0–99
- p-valor do qui-quadrado corrigido (Numerical Recipes gammaQ)
- Correção de população finita no χ²: fator `N/(N-k)`
- p-valor unificado: removidas 3 implementações duplicadas
- Fallback visível no UI quando filtros E3/E4 relaxados
- Fonte de dados: "LotoAgora (derivado da CAIXA)" em vez de "Dados oficiais CAIXA"
- Service Worker restaurado com @vite-pwa/astro v2
- Google Fonts removido → fontes locais via @fontsource
- sitemap.xml e robots.txt gerados automaticamente
- TypeScript strict mode sem erros
- CI roda tsc --noEmit e astro check
- Deploy depende de CI (tests + lint + typecheck)
- Worker: console.log removido em produção (apenas ambiente de desenvolvimento) — E3
- UI: benefício do E3 separado do filtro de calendário; apenas Mega-Sena e Quina — B3
- Decisão de produto: o gerador cria apenas apostas simples (tamanho mínimo por modalidade). Para mais chances, aumentar a quantidade de jogos — A12 (opção B)

### Melhorado
- A11: E4 seed inicial "central" em vez de primeiro candidato arbitrário
- A11: Pool de candidatos E4 aumentado de 30×q para 50×q
- Node: workflows, engines e .nvmrc atualizados para Node 22 — D7

### Removido
- Janela adaptativa (adaptive window) — em loteria honesta nenhuma janela supera o uniforme
- BMA (Bayesian Model Averaging) — verossimilhança inválida
- patternWeights automático em E1/E2 — agora opt-in via flag `padroes`
- lempelZivComplexity (código morto)
- Google Fonts (preconnect removido, fontes locais via @fontsource)
- createRng duplicado em validation.ts (usa mulberry32 de rng.ts)
- maxPorFaixa duplicado em filters.ts / generate-modules/filters.ts
- functor `opt` aceitava chaves genéricas → restrito a 'concursos'
- fractionToDecimal edge case 1/1 → retorna "1.000..."
- atroAcumulado otimizado para passagem reversa única O(N)
- createRng duplicado em validation.ts removido (usa mulberry32 de rng.ts)

### Melhorado
- patternFilter: threshold sd/mean corrigido (0.5*sqrt(k-1) vs 0.95*sqrt(k-2))
- patternFilter: gaps históricos pré-calculados (evita O(candidatos × janela))
- patternFilter: Lempel-Ziv removido (binarização de lista ordenada = constante)
- patternFilter: chi-quadrado de gaps com gaps histórico pré-calculado
- patternWeights: apenas 3 fatores bem fundamentados (coocorrência, janela deslizante, geometria)
- patternWeights: opt-in via flag `padroes` (desligado por padrão)
- A11: E4 seed inicial "central" em vez de primeiro candidato arbitrário
- A11: Pool de candidatos E4 aumentado de 30×q para 50×q
- Lotomania: probabilidade exibida correta para aposta de 50 dezenas
- Sensibilidade: usa últimos nTestes concursos (não os mais antigos)
- SensitivityAnalysis: mediaAcertosTeorica usa tamanhoAposta (não k)
- Validação: testa TODAS as dezenas (não apenas 30)
- Validação: Holm-Bonferroni aplicado a Runs, KS e Ljung-Box
- Validação: KS test usa D+ e D- corretos para distribuições discretas
- Validação: Ljung-Box com limiares Monte Carlo calibrados
- Validação: Testa TODAS as dezenas do universo (não apenas 30)
- Backtest: nTestes padrão = 2000 (poder estatístico)
- Backtest: Teste z na média de acertos (não χ² com floor 0.5)
- Backtest: Lotomania usa tamanhoAposta = 50 (não 20)
- Backtest: χ² agrupa caudas até esperado ≥ 5
- Backtest: Falhas de geração contadas separadamente (nFalhas)
- p-valor unificado: `pValorChiQuadradoExato` de `stats.ts` usado em todo lugar
- Serviço Worker: @vite-pwa/astro v2 com `AstroPWAIntegration` (v2 API)

---

## [0.2.0] - 2026-12-15

### Adicionado
- Página de Metodologia completa
- Página de Simulador Educativo
- Página de Validação Estatística
- Página de Probabilidade
- Service Worker (PWA)
- Fallback visual no UI

### Corrigido
- Lotomania: 50 dezenas por jogo
- Lotomania: faixa válida 0–99
- p-valor χ² exato (Numerical Recipes)
- Correção população finita no χ²
- Fallback visível no UI
- p-valor unificado
- Fonte de dados corrigida
- Service Worker funcional
- Google Fonts removido
- CI com typecheck

---

## [0.1.0] - 2026-11-01

### Adicionado
- Versão inicial do Jogo na Hora
- Gerador com estratégias E0–E4
- Filtros de equilíbrio (E3)
- Diversificação (E4)
- Histórico local no navegador
- Exportação CSV/TXT/Imagem
- Dados históricos da CAIXA via LotoAgora