import { expect, test } from '@playwright/test';

async function aceitarResponsabilidade(page: any) {
  const modal = page.locator('#responsabilidade-modal');
  if (await modal.isVisible().catch(() => false)) {
    await page.getByLabel(/Li e aceito/i).check();
    await page.getByRole('button', { name: /Aceitar e continuar/i }).click();
  }
}

test.setTimeout(300000);

test('home page loads and button works', async ({ page }) => {
  page.on('pageerror', err => console.log(`[PAGE ERROR] ${err.message}`));

  await page.goto('/Projeto-Loteria/');
  await aceitarResponsabilidade(page);

  await page.waitForLoadState('networkidle');

  const btnGerar = page.getByRole('button', { name: /Gerar 3 jogos/i });
  await expect(btnGerar).toBeVisible();
  await expect(btnGerar).not.toBeDisabled();
  await btnGerar.click();

  await page.waitForTimeout(1000);
  await expect(btnGerar).not.toBeDisabled();
});

test('estatisticas page loads', async ({ page }) => {
  page.on('pageerror', err => console.log(`[PAGE ERROR] ${err.message}`));

  await page.goto('/Projeto-Loteria/estatisticas/mega-sena');
  await aceitarResponsabilidade(page);

  await page.waitForLoadState('networkidle');
  await expect(page.getByText(/χ²/)).toBeVisible();
});
