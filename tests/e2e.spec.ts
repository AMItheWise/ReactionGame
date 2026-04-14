import { expect, test, type Page } from '@playwright/test';

async function openGame(page: Page) {
  await page.goto('/?e2e=1&utm_source=qr&utm_campaign=launch');
}

async function startRound(page: Page) {
  await openGame(page);
  await page.getByTestId('primary-action').click();
}

async function finishRound(page: Page) {
  await startRound(page);
  await expect(page.getByTestId('go-signal')).toBeVisible({ timeout: 2_500 });
  await page.getByTestId('primary-action').click();
  await expect(page.getByTestId('result-panel')).toBeVisible();
}

test('loads the intro state', async ({ page }) => {
  await openGame(page);

  await expect(page.getByRole('heading', { name: 'Beat the lights.' })).toBeVisible();
  await expect(page.getByTestId('primary-action')).toContainText('Tap to start');
  await expect(page.getByText('Launch challenge for instant mobile traffic')).toBeVisible();
});

test('detects a false start immediately', async ({ page }) => {
  await startRound(page);
  await page.getByTestId('primary-action').dispatchEvent('pointerdown');

  await expect(page.getByTestId('result-panel')).toContainText('False start');
  await expect(page.getByTestId('locked-panel')).toBeVisible();
});

test('records a reaction and unlocks mocked extended results', async ({ page }) => {
  await finishRound(page);

  await expect(page.getByTestId('reaction-value')).toContainText('ms');

  await page.getByTestId('submit-email').click();
  await expect(page.getByTestId('email-error')).toContainText('valid email');

  await page.getByTestId('email-input').fill('driver@example.com');
  await page.getByTestId('submit-email').click();

  await expect(page.getByTestId('extended-results')).toContainText('Percentile');
  await expect(page.getByTestId('extended-results')).toContainText('Mock rank');
  await expect(page.getByTestId('extended-results')).toContainText('Confirmed');

  await page.reload();
  await expect(page.getByTestId('extended-results')).toBeVisible();
});

test('replay resets the machine and hides the previous result', async ({ page }) => {
  await finishRound(page);

  await page.getByTestId('primary-action').click();

  await expect(page.getByTestId('signal-status')).toHaveText('Hold steady');
  await expect(page.getByTestId('result-panel')).toHaveCount(0);
});
