# ADR 0003 — Hospedagem e headers de segurança

## Contexto

O site está publicado no GitHub Pages. O arquivo `public/_headers` (formato Netlify/Cloudflare) é **ignorado** pelo GitHub Pages, então headers de segurança (CSP, X-Frame-Options, HSTS, Referrer-Policy, Permissions-Policy, COOP/COEP) não são aplicados em produção.

Alternativas avaliadas:

1. **Permanecer no GitHub Pages**: usar `<meta http-equiv="Content-Security-Policy">` no `Base.astro` para CSP. Outros headers (X-Frame-Options, HSTS, etc.) não estão disponíveis via meta tag. `frame-ancestors` só funciona via header HTTP, não via meta.

2. **Migrar para Cloudflare Pages**: suporta `_headers` com regras de segurança completas. Requer mudança de DNS e configuração de build.

3. **Migrar para Netlify**: suporta `_headers` e `_redirects`. Requer mudança de DNS e configuração de build.

## Decisão

Permanecer no **GitHub Pages** por simplicidade, custo zero e integração com o repositório. Adicionar CSP via `<meta http-equiv>` no `Base.astro`. Documentar que headers além de CSP não estão disponíveis em produção.

## Justificativa

- GitHub Pages é gratuito e integrado com o fluxo de CI/CD existente.
- Migrar para Cloudflare Pages ou Netlify adiciona complexidade operacional (DNS, build hooks) sem benefício proporcional para um site estático educativo.
- CSP via meta tag cobre o principal risco (injeção de scripts).
- O site não processa dados sensíveis, então o risco de ausência de HSTS/X-Frame-Options é baixo.

## Consequências

- CSP definido via `<meta http-equiv="Content-Security-Policy" content="...">` em `Base.astro`.
- `frame-ancestors` não funciona via meta tag (cliquejacking não mitigado por header).
- `public/_headers` mantido para referência/documentação, mas não aplicado pelo GitHub Pages.
- Se no futuro for necessário headers de segurança completos, reavaliar migração para Cloudflare Pages ou Netlify.

## Relacionado

- D3: `_headers` é ignorado no GitHub Pages
- D4: sitemap.xml e robots.txt apontam para example.com (corrigido com @astrojs/sitemap)
