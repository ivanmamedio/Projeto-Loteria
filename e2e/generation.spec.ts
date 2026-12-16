import { expect, test } from '@playwright/test';

async function aceitarResponsabilidade(page: any) {
  const modal = page.locator('#responsabilidade-modal');
  if (await modal.isVisible().catch(() => false)) {
    await page.getByLabel(/Li e aceito/i).check();
    await page.getByRole('button', { name: /Aceitar e continuar/i }).click();
  }
}

// Increase timeout for generation tests
test.setTimeout(120000);

test('home generates 3 games', async ({ page }) => {
  page.on('console', msg => console.log(`[CONSOLE] ${msg.type()}: ${msg.text()}`));
  page.on('pageerror', err => console.log(`[PAGE ERROR] ${err.message}`));
  page.on('console', msg => {
    if (msg.type() === 'error') {
      console.log(`[CONSOLE ERROR] ${msg.text()}`);
    }
  });
  
  await page.goto('/Projeto-Loteria/');
  await aceitarResponsabilidade(page);
  
  // Wait for the page to fully load (data, worker, etc.)
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);
  
  // Select E0 strategy (uniform, fastest) and ensure no extra options
  await page.selectOption('#estrategia', 'E0');
  await page.uncheck('#filtros').catch(() => {});
  await page.uncheck('#diversificar').catch(() => {});
  await page.uncheck('#evitaCal').catch(() => {});
  
  const btnGerar = page.getByRole('button', { name: /Gerar 3 jogos/i });
  await expect(btnGerar).toBeVisible();
  
  // Check if progress container appears
  await btnGerar.click();
  
  // Wait a bit for progress to start
  await page.waitForTimeout(2000);
  
  // Check page content after click
  const pageContent = await page.content();
  console.log('[TEST] Page content length:', pageContent.length);
  console.log('[TEST] Has resultado-avancado:', pageContent.includes('resultado-avancado'));
  console.log('[TEST] Has game-card:', pageContent.includes('game-card'));
  console.log('[TEST] Has alert-error:', pageContent.includes('alert-error'));
  console.log('[TEST] Has progress-container:', pageContent.includes('progress-container'));
  
  // Check for any error alerts
  const errorAlert = page.locator('.alert-error');
  if (await errorAlert.count() > 0) {
    const errorText = await errorAlert.textContent();
    console.log(`[TEST] Error alert found: ${errorText}`);
  }
  
  // Check progress container
  const progressContainer = page.locator('.progress-container');
  if (await progressContainer.count() > 0) {
    console.log('[TEST] Progress container found');
    const progressText = page.locator('.progress-text');
    if (await progressText.count() > 0) {
      const text = await progressText.textContent();
      console.log(`[TEST] Progress: ${text}`);
    }
  }
  
  // Check if results already exist
  const results = page.locator('#resultado-avancado .game-card');
  const count = await results.count();
  console.log(`[TEST] Game cards found: ${count}`);
  
  // Wait for generation to complete with longer timeout
  await page.waitForFunction(
    () => document.querySelectorAll('#resultado-avancado .game-card').length >= 3,
    { timeout: 100000 }
  );
  
  await expect(results).toHaveCount(3);
});

test('generated games are distinct', async ({ page }) => {
  await page.goto('/Projeto-Loteria/');
  await aceitarResponsabilidade(page);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);
  
  // Select E0 strategy (uniform, fastest) and ensure no extra options
  await page.selectOption('#estrategia', 'E0');
  await page.uncheck('#filtros').catch(() => {});
  await page.uncheck('#diversificar').catch(() => {});
  await page.uncheck('#evitaCal').catch(() => {});
  
  await page.getByRole('button', { name: /Gerar 3 jogos/i }).click();
  
  await page.waitForFunction(
    () => document.querySelectorAll('#resultado-avancado .game-card').length >= 3,
    { timeout: 100000 }
  );
  
  const results = page.locator('#resultado-avancado .game-card');
  await expect(results).toHaveCount(3);
  const texts = await results.allTextContents();
  expect(new Set(texts.map((t) => t.trim())).size).toBe(3);
  // no extra assertion
});

test('estatisticas shows qui-quadrado', async ({ page }) => {
  await page.goto('/Projeto-Loteria/estatisticas/mega-sena');
  await aceitarResponsabilidade(page);
  await expect(page.getByText(/χ²/)).toBeVisible();
});

test('estatisticas shows janela recente', async ({ page }) => {
  await page.goto('/Projeto-Loteria/estatisticas/lotofacil');
  await aceitarResponsabilidade(page);
  await expect(page.getByText(/Janela recente:/i)).toBeVisible();
});

test('filter flow generates games with meta', async ({ page }) => {
  await page.goto('/Projeto-Loteria/');
  await aceitarResponsabilidade(page);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);
  
  await page.selectOption('#modalidade', 'mega-sena');
  await page.selectOption('#estrategia', 'E1');
  await page.check('#filtros');
  await page.uncheck('#diversificar').catch(() => {});
  await page.uncheck('#evitaCal').catch(() => {});
  await page.fill('#quantidade', '2');
  await page.click('#btn-gerar');
  
  await page.waitForFunction(
    () => document.querySelectorAll('#resultado-avancado .game-card').length >= 2,
    { timeout: 100000 }
  );
  
  const results = page.locator('#resultado-avancado .game-card');
  await expect(results).toHaveCount(2);
  await expect(page.locator('#meta')).toContainText(/Taxa de aceitação/);
  const texts = await results.allTextContents();
  for (const text of texts) {
    expect(text.trim().length).toBeGreaterThan(0);
  }
});

test('diversify flow generates distinct games', async ({ page }) => {
  await page.goto('/Projeto-Loteria/');
  await aceitarResponsabilidade(page);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);
  
  await page.selectOption('#estrategia', 'E1');
  await page.check('#diversificar');
  await page.uncheck('#filtros').catch(() => {});
  await page.uncheck('#evitaCal').catch(() => {});
  await page.fill('#quantidade', '3');
  await page.click('#btn-gerar');
  
  await page.waitForFunction(
    () => document.querySelectorAll('#resultado-avancado .game-card').length >= 3,
    { timeout: 100000 }
  );
  
  const results = page.locator('#resultado-avancado .game-card');
  await expect(results).toHaveCount(3);
  const texts = await results.allTextContents();
  expect(new Set(texts.map((t) => t.trim())).size).toBe(3);
});
