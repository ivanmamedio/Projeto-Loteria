# ADR 0004 — Fonte de dados históricos

## Contexto

O site exibe dados históricos de loterias da CAIXA (Mega-Sena, Lotofácil, Quina, Lotomania). O ETL baixa os dados do **LotoAgora** (`lotoagora.com.br/downloads/`), não diretamente da API oficial da CAIXA. O site, no entanto, menciona "Dados oficiais CAIXA" em algumas páginas, o que pode ser misleading.

Alternativas avaliadas:

1. **Manter LotoAgora + ajustar texto**: trocar "Dados oficiais CAIXA" para "derivados dos resultados da CAIXA, via LotoAgora" em todas as páginas. Simples, sem mudança de infraestrutura.

2. **Usar API oficial da CAIXA**: o código já cita `servicebus3.caixa.gov.br/portaldeloterias/api/` como fonte oficial. Requer implementação de cliente HTTP, tratamento de autenticação/rate-limiting, e fallback caso a API esteja indisponível.

3. **Manter LotoAgora com validação cruzada**: baixar de LotoAgora e validar os últimos N concursos contra a API oficial da CAIXA a cada atualização, falhando o workflow se divergirem.

## Decisão

Manter **LotoAgora como fonte principal** e ajustar o texto do site para refletir corretamente a origem dos dados ("derivados dos resultados da CAIXA, via LotoAgora"). Não adotar a API oficial da CAIXA como fonte principal devido à complexidade de manutenção e dependência de endpoint externo não documentado publicamente.

## Justificativa

- LotoAgora já fornece CSVs estruturados e atualizados regularmente.
- A API oficial da CAIXA não é um endpoint público documentado; pode mudar sem aviso.
- A transparência sobre a origem dos dados é mais importante que afirmar falsamente ser "oficial CAIXA".
- O ETL já está construído em torno de CSVs do LotoAgora.

## Consequências

- Texto do site atualizado: home, `/dados`, `/sobre`, `llms.txt` e rodapé dizem "derivados dos resultados da CAIXA, via LotoAgora".
- JSONs publicados incluem `"source": "LotoAgora (derivado da CAIXA)"`.
- Se no futuro for desejada validação cruzada, implementar comparação dos últimos N concursos com fonte secundária no workflow `update-data.yml`.

## Relacionado

- B1: "Dados oficiais Caixa" vs. fonte real (LotoAgora)
- D2: `/api/*` não funciona em build estático
