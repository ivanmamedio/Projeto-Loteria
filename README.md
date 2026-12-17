# Jogo na Hora — Gerador de combinações de loteria

Site educativo, independente e transparente para geração de combinações de loterias da CAIXA (Mega-Sena, Lotofácil, Quina, Lotomania).  
Sem promessas falsas, 100% transparente, código aberto.

> **Aviso:** Este site é independente, gratuito e destinado a pessoas com 18 anos ou mais. As combinações são geradas por algoritmos e não garantem prêmio nem vantagem estatística. Jogue com responsabilidade.

---

## 🎯 O que é o Jogo na Hora?

O **Jogo na Hora** é uma ferramenta educativa para organizar e diversificar suas apostas em loterias da CAIXA (Mega-Sena, Lotofácil, Quina, Lotomania).  

- **Estratégias descritivas (E0–E4):** Aleatória, Frequência, Atraso, Filtros de equilíbrio, Diversificação.  
- **Apostas simples:** O gerador cria jogos com o tamanho mínimo da aposta de cada modalidade (Mega-Sena: 6, Lotofácil: 15, Quina: 5, Lotomania: 50 dezenas). Para mais chances, aumente a quantidade de jogos — não o tamanho de cada aposta.  
- **Metodologia aberta:** Todas as fórmulas (F1–F13) e estratégias documentadas com limitações claras.  
- **Privacidade real:** Zero coleta de dados pessoais. Histórico fica só no seu navegador. Sem cookies de rastreamento.  
- **Performance:** Astro + CSS puro = carregamento instantâneo. Core Web Vitals otimizados.  
- **Código aberto:** Lógica de geração e regras auditáveis no GitHub. Qualquer um pode verificar a implementação.  

> ⚠️ **Aviso de probabilidade:** Em sorteio justo, toda combinação válida tem a mesma probabilidade de sorteio. As fórmulas deste site servem para descrever o histórico, organizar e diversificar jogos — nunca para prometer vantagem estatística.

---

## 🚀 Requisitos

- Node.js 22+ (LTS)
- npm 10+

---

## 🛠️ Instalação

```bash
npm install
```

---

## 💻 Desenvolvimento

```bash
npm run dev
```

Acesse `http://localhost:4321` no navegador.

---

## 🏗️ Estrutura de pastas

```
src/
  domain/        # Lógica de domínio puro (RNG, regras, gerador, filtros, estatísticas)
  pages/         # Páginas Astro (rotas)
  ui/            # Scripts cliente (index-script, stats-hero, etc.)
  workers/       # Web Workers (geração em background)
  layouts/       # Layouts Astro (Base.astro)
  components/    # Componentes reutilizáveis
  utils/         # Utilitários (base-url, format, etc.)
public/
  data/          # JSONs e CSVs das loterias
  sw.js          # Service Worker (PWA)
.github/
  workflows/     # CI, deploy, update-data
tests/           # Testes E2E (Playwright)
```

---

```bash
npm run build
```

Gera arquivos estáticos em `dist/` prontos para deploy no GitHub Pages, Netlify, Vercel, etc.

---

## 🧪 Testes

```bash
# Testes unitários (Vitest)
npm run test:unit

# Testes end-to-end (Playwright)
npm run test:e2e
```

---

## ✅ Qualidade de código

```bash
# Lint + formatação (Biome)
npm run check

# Verificação de tipos (TypeScript)
npm run typecheck
# ou: npx tsc --noEmit
```

---

## 📊 Dados históricos

```bash
# Baixar CSVs da CAIXA/LotoAgora, converter para JSON
npm run data:import

# Validar integridade dos JSONs
npm run data:check
```

---

## ⚙️ Variáveis de ambiente

Copie `.env.example` para `.env` e ajuste conforme necessário.  
Veja `.env.example` para detalhes.

---

## 📚 Documentação

- [Metodologia completa](/metodologia) — Fórmulas F1–F13, estratégias E0–E4, probabilidades.
- [Como funciona](/como-funciona) — Guia prático de uso.
- [Estatísticas](/estatisticas) — Frequência, atraso, pares/ímpares, soma.
- [Dados](/dados) — CSVs e JSONs brutos para download.
- [Simulador](/simulador) — Backtest educativo (walk-forward).
- [Validação](/validacao) — Testes de aleatoriedade no histórico.
- [Probabilidade](/probabilidade) — Calculadora de chances por faixa de prêmio.

---

## 🤝 Como contribuir

Veja [CONTRIBUTING.md](CONTRIBUTING.md) para guias de:
- Reportar bugs
- Sugerir melhorias
- Enviar Pull Requests
- Código de conduta

---

## 📄 Licença

[MIT](LICENSE) — Código aberto, use livremente com atribuição.  
Dados derivados dos resultados da CAIXA via [LotoAgora](https://lotoagora.com.br/).

---

## ⚖️ Aviso legal

Este site é **independente**, não tem vínculo com a CAIXA Econômica Federal.  
Resultados oficiais **sempre** em: [loterias.caixa.gov.br](https://loterias.caixa.gov.br/).  
Jogue com responsabilidade. Público adulto (18+).  
Resultados válidos são sempre os divulgados pela CAIXA.
