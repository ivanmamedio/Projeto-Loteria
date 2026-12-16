# Guia de Contribuição

Obrigado por considerar contribuir para o **Jogo na Hora**! 🎉

Este documento orienta como reportar bugs, sugerir melhorias e enviar Pull Requests.

---

## 🐛 Reportando Bugs

Antes de abrir uma issue, verifique se já não existe uma issue similar aberta.

### Template para Bug Report

```markdown
**Descrição do bug**
Descrição clara e concisa do problema.

**Passos para reproduzir**
1. Vá para '...'
2. Clique em '...'
3. Role até '...'
4. Veja o erro

**Comportamento esperado**
O que você esperava que acontecesse.

**Screenshots**
Se aplicável, adicione screenshots.

**Ambiente:**
- OS: [ex: Windows 11, Ubuntu 22.04]
- Navegador: [ex: Chrome 120, Firefox 121]
- Node.js: [ex: 22.12.0]
- npm: [ex: 10.9.0]

**Contexto adicional**
Qualquer outra informação relevante.
```

---

## 💡 Sugerindo Melhorias

Ideias são bem-vindas! Abra uma issue com:

- **Título claro** descrevendo a funcionalidade
- **Motivação**: por que isso seria útil?
- **Alternativas consideradas**: outras abordagens que você pensou
- **Contexto adicional**: mockups, referências, etc.

---

## 🔧 Enviando Pull Requests

### Checklist antes de abrir o PR

- [ ] Código passa em `npm run check` (Biome lint + format)
- [ ] Código passa em `npx tsc --noEmit` (TypeScript strict)
- [ ] Testes unitários passam: `npm run test:unit`
- [ ] Build passa: `npm run build`
- [ ] Testes e2e passam (se aplicável): `npm run test:e2e`
- [ ] Documentação atualizada (README, CHANGELOG, comentários no código)
- [ ] Commits seguem [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/)

### Fluxo recomendado

```bash
# 1. Fork o repositório
# 2. Clone seu fork
git clone https://github.com/seu-usuario/Projeto-Loteria.git

# 3. Crie uma branch descritiva
git checkout -b feat/nova-funcionalidade
# ou: fix/corrigir-bug-x, docs/atualizar-readme, etc.

# 4. Faça suas alterações
# 5. Rode os testes e quality checks
npm run check
npx tsc --noEmit
npm run test:unit
npm run build

# 6. Commit seguindo Conventional Commits
git add .
git commit -m "feat: adiciona nova funcionalidade X"

# 6. Push e abra o PR
git push origin feat/nova-funcionalidade
# Abra o PR no GitHub
```

### Padrão de Commits (Conventional Commits)

```
<tipo>(<escopo>): <descrição curta>

[corpo opcional]

[rodapé opcional]
```

**Tipos:**
- `feat`: Nova funcionalidade
- `fix`: Correção de bug
- `docs`: Documentação
- `style`: Formatação (sem mudança de lógica)
- `refactor`: Refatoração (sem mudança de comportamento)
- `perf`: Performance
- `test`: Testes
- `chore`: Manutenção, build, deps
- `ci`: CI/CD

**Exemplos:**
```
feat(generator): adiciona estratégia E5 de diversificação
fix(lotomania): corrige validação de dezenas 0-99
docs(readme): adiciona seção de troubleshooting
refactor(weights): remove pesos contraditórios
perf(patterns): adiciona cache para pmiMatriz
```

---

## 🧪 Testes

### Unitários
```bash
npm run test:unit
```

### End-to-End (Playwright)
```bash
npm run test:e2e
```

### Coverage
```bash
npm run test:unit -- --coverage
```

---

## 📝 Padrões de Código

### TypeScript
- `strict: true` no tsconfig
- Evite `any` — use tipos explícitos
- Prefira `type` sobre `interface` para tipos simples
- Use `readonly` e `const` sempre que possível

### Testes
- Nomes de testes em português, descritivos
- Um `describe` por arquivo/função
- `it` descreve o comportamento esperado
- Use `expect` do Vitest

### Commits
- Mensagens em português
- Primeira linha ≤ 72 caracteres
- Corpo explica *o quê* e *por quê*, não *como*

---

## 🏷️ Labels das Issues

| Label | Significado |
|-------|-------------|
| `bug` | Comportamento incorreto |
| `feature` | Nova funcionalidade |
| `docs` | Documentação |
| `refactor` | Refatoração |
| `performance` | Performance |
| `test` | Testes |
| `chore` | Manutenção |
| `good first issue` | Boa para iniciantes |
| `help wanted` | Precisa de ajuda |
| `breaking change` | Mudança quebrando compatibilidade |

---

## 📞 Contato

- Issues: [GitHub Issues](https://github.com/ivanmamedio/Projeto-Loteria/issues)
- Discussões: [GitHub Discussions](https://github.com/ivanmamedio/Projeto-Loteria/discussions)

---

Obrigado por contribuir! 🎉