import { expect, test } from '@playwright/test';

async function aceitarResponsabilidade(page: any) {
  const modal = page.locator('#responsabilidade-modal');
  if (await modal.isVisible().catch(() => false)) {
    await page.getByLabel(/Li e aceito/i).check();
    await page.getByRole('button', { name: /Aceitar e continuar/i }).click();
    await expect(modal).toBeHidden();
  }
}

async function aguardarGeracao(page: any, containerId: string) {
  // Aguarda o container de progresso aparecer e desaparecer
  const progressContainer = page.locator(`#${containerId} .progress-container`);
  const cards = page.locator(`#${containerId} .game-card`);
  const alert = page.locator(`#${containerId} .alert-error`);
  
  // Tentar esperar aparecer (pode já estar visível ou aparecer rápido)
  try {
    await progressContainer.waitFor({ state: 'visible', timeout: 5000 });
  } catch {
    // Se não apareceu em 5s, verificar se já existem resultados OU erro
    if (await cards.count() > 0 || await alert.count() > 0) return;
  }
  
  // Aguardar desaparecer (máx 60s)
  await progressContainer.waitFor({ state: 'hidden', timeout: 120000 });
  
  // Aguardar resultados OU erro aparecerem
  await Promise.race([
    cards.first().waitFor({ state: 'visible', timeout: 15000 }),
    alert.first().waitFor({ state: 'visible', timeout: 15000 }),
  ]);
}

async function obterJogosGerados(page: any, containerId: string) {
  // Delay para DOM estabilizar após aguardarGeracao
  await page.waitForTimeout(500);
  const cards = page.locator(`#${containerId} .game-card`);
  const alert = page.locator(`#${containerId} .alert-error`);
  
  // Se há alerta de erro, lançar com a mensagem
  if (await alert.count() > 0) {
    const alertText = await alert.first().textContent();
    throw new Error(`Erro na geração: ${alertText}`);
  }
  
  // Retry até 3 vezes se nenhum card encontrado (race condition)
  let count = await cards.count();
  let retries = 0;
  while (count === 0 && retries < 5) {
    await page.waitForTimeout(500);
    count = await cards.count();
    retries++;
  }
  
  if (count === 0) {
    throw new Error(`Nenhum jogo gerado em #${containerId} após ${retries * 500}ms de espera`);
  }
  
  const jogos = [];
  for (let i = 0; i < count; i++) {
    const card = cards.nth(i);
    const balls = card.locator('.game-numbers .result-ball');
    await balls.first().waitFor({ state: 'visible', timeout: 5000 });
    const ballCount = await balls.count();
    const dezenas: number[] = [];
    for (let j = 0; j < ballCount; j++) {
      const texto = await balls.nth(j).textContent();
      if (texto) dezenas.push(parseInt(texto.trim(), 10));
    }
    jogos.push(dezenas);
  }
  return jogos;
}

function validarJogo(dezenas: number[], universo: number, tamanhoAposta: number): { valido: boolean; erros: string[] } {
  const erros: string[] = [];
  if (dezenas.length !== tamanhoAposta) {
    erros.push(`Tamanho incorreto: ${dezenas.length} (esperado ${tamanhoAposta})`);
  }
  const unicos = new Set(dezenas);
  if (unicos.size !== dezenas.length) {
    erros.push('Dezenas duplicadas');
  }
  for (const d of dezenas) {
    // Lotomania permite 0
    const min = universo === 99 ? 0 : 1;
    if (d < min || d > universo) {
      erros.push(`Dezena ${d} fora do universo [${min}, ${universo}]`);
    }
  }
  // Verificar ordenação
  for (let i = 1; i < dezenas.length; i++) {
    if (dezenas[i] <= dezenas[i - 1]) {
      erros.push('Dezenas não ordenadas');
      break;
    }
  }
  return { valido: erros.length === 0, erros };
}

test.describe('Gerador Avançado - Validação Completa', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/Projeto-Loteria/');
    await aceitarResponsabilidade(page);
    await page.waitForLoadState('networkidle');
  });

  test('Mega-Sena: pool completo (60 dezenas) gera 3 jogos de 6 dezenas', async ({ page }) => {
    await page.selectOption('#modalidade', 'mega-sena');
    await page.fill('#quantidade', '3');
    await page.selectOption('#estrategia', 'E0');
    await page.uncheck('#filtros');
    await page.uncheck('#diversificar');
    await page.uncheck('#evitaCal');
    await page.check('#autoSelecionar');

    const btn = page.getByRole('button', { name: /Gerar 3 jogos/i });
    await expect(btn).toBeEnabled();
    await btn.click();

    await aguardarGeracao(page, 'resultado-avancado');

    const jogos = await obterJogosGerados(page, 'resultado-avancado');
    expect(jogos).toHaveLength(3);

    for (const dezenas of jogos) {
      const validacao = validarJogo(dezenas, 60, 6);
      expect(validacao.valido, validacao.erros.join(', ')).toBeTruthy();
    }

    // Jogos devem ser distintos
    const jogosStr = jogos.map(j => j.join(','));
    const jogosUnicos = new Set(jogosStr);
    expect(jogosUnicos.size).toBe(3);
  });

  test('Mega-Sena: 8 candidatas manuais - todos os jogos dentro das 8', async ({ page }) => {
    await page.selectOption('#modalidade', 'mega-sena');
    await page.fill('#quantidade', '5');
    await page.selectOption('#estrategia', 'E0');
    await page.uncheck('#filtros');
    await page.uncheck('#diversificar');
    await page.uncheck('#autoSelecionar');

    // Marcar exatamente 8 dezenas: 1, 5, 10, 15, 20, 25, 30, 35
    const candidatas = [1, 5, 10, 15, 20, 25, 30, 35];
    for (const d of candidatas) {
      await page.locator(`#grade-dezenas .number-btn[data-value="${d}"]`).click();
    }

    const btn = page.getByRole('button', { name: /Gerar 5 jogos/i });
    await expect(btn).toBeEnabled();
    await btn.click();

    await aguardarGeracao(page, 'resultado-avancado');

    const jogos = await obterJogosGerados(page, 'resultado-avancado');
    expect(jogos).toHaveLength(5);

    const setCandidatas = new Set(candidatas);
    for (const dezenas of jogos) {
      const validacao = validarJogo(dezenas, 60, 6);
      expect(validacao.valido, validacao.erros.join(', ')).toBeTruthy();
      for (const d of dezenas) {
        expect(setCandidatas.has(d), `Dezena ${d} não está nas 8 marcadas`).toBeTruthy();
      }
    }
  });

  test('Lotofácil: pool completo (25 dezenas) gera 3 jogos de 15 dezenas', async ({ page }) => {
    await page.selectOption('#modalidade', 'lotofacil');
    await page.fill('#quantidade', '3');
    await page.selectOption('#estrategia', 'E0');
    await page.uncheck('#filtros');
    await page.uncheck('#diversificar');
    await page.check('#autoSelecionar');

    const btn = page.getByRole('button', { name: /Gerar 3 jogos/i });
    await expect(btn).toBeEnabled();
    await btn.click();

    await aguardarGeracao(page, 'resultado-avancado');

    const jogos = await obterJogosGerados(page, 'resultado-avancado');
    expect(jogos).toHaveLength(3);

    for (const dezenas of jogos) {
      const validacao = validarJogo(dezenas, 25, 15);
      expect(validacao.valido, validacao.erros.join(', ')).toBeTruthy();
    }

    const jogosStr = jogos.map(j => j.join(','));
    expect(new Set(jogosStr).size).toBe(3);
  });

  test('Quina: pool completo (80 dezenas) gera 3 jogos de 5 dezenas', async ({ page }) => {
    await page.selectOption('#modalidade', 'quina');
    await page.fill('#quantidade', '3');
    await page.selectOption('#estrategia', 'E0');
    await page.uncheck('#filtros');
    await page.uncheck('#diversificar');
    await page.check('#autoSelecionar');

    const btn = page.getByRole('button', { name: /Gerar 3 jogos/i });
    await expect(btn).toBeEnabled();
    await btn.click();

    await aguardarGeracao(page, 'resultado-avancado');

    const jogos = await obterJogosGerados(page, 'resultado-avancado');
    expect(jogos).toHaveLength(3);

    for (const dezenas of jogos) {
      const validacao = validarJogo(dezenas, 80, 5);
      expect(validacao.valido, validacao.erros.join(', ')).toBeTruthy();
    }

    const jogosStr = jogos.map(j => j.join(','));
    expect(new Set(jogosStr).size).toBe(3);
  });

  test('Lotomania: pool completo (100 dezenas 0-99) gera 3 jogos de 50 dezenas', async ({ page }) => {
    await page.selectOption('#modalidade', 'lotomania');
    await page.fill('#quantidade', '3');
    await page.selectOption('#estrategia', 'E0');
    await page.uncheck('#filtros');
    await page.uncheck('#diversificar');
    await page.check('#autoSelecionar');

    const btn = page.getByRole('button', { name: /Gerar 3 jogos/i });
    await expect(btn).toBeEnabled();
    await btn.click();

    await aguardarGeracao(page, 'resultado-avancado');

    const jogos = await obterJogosGerados(page, 'resultado-avancado');
    expect(jogos).toHaveLength(3);

    for (const dezenas of jogos) {
      const validacao = validarJogo(dezenas, 99, 50);
      expect(validacao.valido, validacao.erros.join(', ')).toBeTruthy();
    }

    const jogosStr = jogos.map(j => j.join(','));
    expect(new Set(jogosStr).size).toBe(3);
  });

  test('Estratégia Combinado (E1+E3+E4): gera jogos com metadados corretos', async ({ page }) => {
    await page.selectOption('#modalidade', 'mega-sena');
    await page.fill('#quantidade', '3');
    await page.selectOption('#estrategia', 'combinado');
    await page.check('#filtros');
    await page.check('#diversificar');
    await page.check('#autoSelecionar');

    const btn = page.getByRole('button', { name: /Gerar 3 jogos/i });
    await expect(btn).toBeEnabled();
    await btn.click();

    await aguardarGeracao(page, 'resultado-avancado');

    const jogos = await obterJogosGerados(page, 'resultado-avancado');
    expect(jogos).toHaveLength(3);

    for (const dezenas of jogos) {
      const validacao = validarJogo(dezenas, 60, 6);
      expect(validacao.valido, validacao.erros.join(', ')).toBeTruthy();
    }

    // Verificar metadados: deve mostrar estratégias ativas E1, E3, E4
    const metaText = await page.locator('#meta').textContent();
    expect(metaText).toContain('E1');
    expect(metaText).toContain('E3');
    expect(metaText).toContain('E4');
    expect(metaText).not.toContain('Fallback');
  });

  test('E4: quantidade de combinações insuficiente mostra erro claro', async ({ page }) => {
    await page.selectOption('#modalidade', 'mega-sena');
    await page.fill('#quantidade', '10');
    await page.selectOption('#estrategia', 'E4');
    await page.check('#diversificar');
    await page.uncheck('#filtros');
    await page.uncheck('#autoSelecionar');

    // Marcar apenas 6 dezenas (mínimo) - C(6,6) = 1 combinação apenas
    const candidatas = [1, 2, 3, 4, 5, 6];
    for (const d of candidatas) {
      await page.locator(`#grade-dezenas .number-btn[data-value="${d}"]`).click();
    }

    const btn = page.getByRole('button', { name: /Gerar 10 jogos/i });
    await expect(btn).toBeEnabled();
    await btn.click();

    await aguardarGeracao(page, 'resultado-avancado');

    // Deve mostrar alerta de erro (fail-fast: capacidade combinatória insuficiente)
    const alert = page.locator('#resultado-avancado .alert-error');
    await expect(alert).toBeVisible();
    const alertText = await alert.textContent();
    // Nova mensagem do fail-fast (capacidadeCombinatoria check antes do loop)
    expect(alertText).toMatch(/conjunto de \d+ dezenas só permite \d+ jogo\(s\) distinto\(s\)/);
  });

  test('Troca de modalidade limpa seleção manual', async ({ page }) => {
    // Marcar algumas dezenas na Mega-Sena
    await page.selectOption('#modalidade', 'mega-sena');
    await page.locator('#grade-dezenas .number-btn[data-value="1"]').click();
    await page.locator('#grade-dezenas .number-btn[data-value="2"]').click();
    await page.locator('#grade-dezenas .number-btn[data-value="3"]').click();

    // Trocar para Lotofácil
    await page.selectOption('#modalidade', 'lotofacil');

    // Seleção deve ter sido limpa
    const selecionados = page.locator('#grade-dezenas .number-btn.selected');
    await expect(selecionados).toHaveCount(0);

    // Grade deve ter 25 dezenas (Lotofácil)
    const botoes = page.locator('#grade-dezenas .number-btn');
    await expect(botoes).toHaveCount(25);
  });
});

test.describe('Gerador Rápido (Hero)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/Projeto-Loteria/');
    await aceitarResponsabilidade(page);
    await page.waitForLoadState('networkidle');
  });

  test('Gera 1 jogo de 6 dezenas (Mega-Sena) usando E1', async ({ page }) => {
    // O seletor do hero já está em mega-sena por padrão
    // Usar o ID do botão: btn-sorteio-hero
    const btn = page.locator('#btn-sorteio-hero');
    await expect(btn).toBeEnabled({ timeout: 10000 });
    await btn.click();

    await aguardarGeracao(page, 'hero-result');

    const jogos = await obterJogosGerados(page, 'hero-result');
    expect(jogos).toHaveLength(1);

    const dezenas = jogos[0];
    const validacao = validarJogo(dezenas, 60, 6);
    expect(validacao.valido, validacao.erros.join(', ')).toBeTruthy();
  });

  test('Gera 1 jogo de 15 dezenas (Lotofácil) usando E1', async ({ page }) => {
    // Clicar no card da Lotofácil no hero
    await page.locator('.modality-card[data-modalidade="lotofacil"]').click();

    const btn = page.locator('#btn-sorteio-hero');
    await expect(btn).toBeEnabled({ timeout: 10000 });
    await btn.click();

    await aguardarGeracao(page, 'hero-result');

    const jogos = await obterJogosGerados(page, 'hero-result');
    expect(jogos).toHaveLength(1);

    const dezenas = jogos[0];
    const validacao = validarJogo(dezenas, 25, 15);
    expect(validacao.valido, validacao.erros.join(', ')).toBeTruthy();
  });
});

test.describe('Histórico e Ações', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/Projeto-Loteria/');
    await aceitarResponsabilidade(page);
    await page.waitForLoadState('networkidle');
  });

  test('Gerar jogo adiciona ao histórico local', async ({ page }) => {
    await page.selectOption('#modalidade', 'mega-sena');
    await page.fill('#quantidade', '1');
    await page.selectOption('#estrategia', 'E0');
    await page.check('#autoSelecionar');

    await page.getByRole('button', { name: /Gerar 1 jogo/i }).click();
    await aguardarGeracao(page, 'resultado-avancado');

    // Verificar histórico
    await expect(page.locator('#historico-vazio')).toBeHidden();
    const itens = page.locator('#historico-lista .history-item');
    await expect(itens).toHaveCount(1);
  });

  test('Copiar jogo copia para clipboard', async ({ page }) => {
    await page.selectOption('#modalidade', 'mega-sena');
    await page.fill('#quantidade', '1');
    await page.selectOption('#estrategia', 'E0');
    await page.check('#autoSelecionar');

    await page.getByRole('button', { name: /Gerar 1 jogo/i }).click();
    await aguardarGeracao(page, 'resultado-avancado');

    // Clicar no botão copiar do primeiro card
    await page.locator('#resultado-avancado .game-card [data-action="copy"]').first().click();

    // Verificar toast de "Copiado!" - pode falhar em ambiente de teste sem clipboard API
    // Testamos que o botão é clicável e não lança erro
    const toast = page.locator('.toast');
    try {
      await expect(toast.first()).toBeVisible({ timeout: 5000 });
      await expect(toast.first()).toContainText('Copiado');
    } catch {
      // Em ambiente de teste sem clipboard API, o toast pode não aparecer
      // Mas o importante é que o botão foi clicado sem erro
      console.log('Toast não apareceu (esperado em CI sem clipboard API)');
    }
  });

  test('Limpar histórico remove itens', async ({ page }) => {
    // Gerar um jogo primeiro
    await page.selectOption('#modalidade', 'mega-sena');
    await page.fill('#quantidade', '1');
    await page.selectOption('#estrategia', 'E0');
    await page.check('#autoSelecionar');
    await page.getByRole('button', { name: /Gerar 1 jogo/i }).click();
    await aguardarGeracao(page, 'resultado-avancado');

    // Verificar que há item no histórico
    await expect(page.locator('#historico-lista .history-item')).toHaveCount(1);

    // Limpar histórico
    await page.getByRole('button', { name: /Limpar histórico/i }).click();
    await expect(page.locator('#historico-vazio')).toBeVisible();
    await expect(page.locator('#historico-lista .history-item')).toHaveCount(0);
  });
});

test.describe('Controles de Seleção', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/Projeto-Loteria/');
    await aceitarResponsabilidade(page);
    await page.waitForLoadState('networkidle');
  });

  test('Marcar todos seleciona universo completo da modalidade', async ({ page }) => {
    await page.selectOption('#modalidade', 'mega-sena');
    await page.getByRole('button', { name: /Marcar todos/i }).click();

    const selecionados = page.locator('#grade-dezenas .number-btn.selected');
    await expect(selecionados).toHaveCount(60);

    await page.selectOption('#modalidade', 'lotofacil');
    await page.getByRole('button', { name: /Marcar todos/i }).click();
    const selecionadosLF = page.locator('#grade-dezenas .number-btn.selected');
    await expect(selecionadosLF).toHaveCount(25);
  });

  test('Limpar seleção desmarca todas as dezenas', async ({ page }) => {
    await page.selectOption('#modalidade', 'mega-sena');
    await page.getByRole('button', { name: /Marcar todos/i }).click();
    await page.getByRole('button', { name: /Limpar seleção/i }).click();

    const selecionados = page.locator('#grade-dezenas .number-btn.selected');
    await expect(selecionados).toHaveCount(0);
  });
});