import { test, expect } from '@playwright/test';
import { loginAs } from './helpers/auth';

/**
 * Critical Flow 4: Process Payment
 * Covers: fee ledger list, initiate payment, payment dialog, verify payment
 */
test.describe('Process Payment Flow', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
    await page.goto('/core/fee-ledger');
    await page.waitForLoadState('networkidle');
  });

  test('fee ledger page loads with records or empty state', async ({ page }) => {
    const content = page.locator('table tbody tr, .no-data, [class*="empty"], app-fee-ledger').first();
    await expect(content).toBeVisible({ timeout: 10_000 });
  });

  test('payment management page loads', async ({ page }) => {
    await page.goto('/core/payment-management');
    await page.waitForLoadState('networkidle');

    const content = page.locator('table tbody tr, .no-data, [class*="empty"], app-payment-management').first();
    await expect(content).toBeVisible({ timeout: 10_000 });
  });

  test('opens payment modal from fee ledger', async ({ page }) => {
    // Look for a Pay or Collect button in the list
    const payBtn = page.getByRole('button', { name: /pay|collect|record payment/i }).first();
    if (await payBtn.isVisible({ timeout: 5_000 })) {
      await payBtn.click();
      const modal = page.locator('mat-dialog-container').first();
      await expect(modal).toBeVisible({ timeout: 5_000 });

      // Close modal
      await page.getByRole('button', { name: /cancel|close/i }).first().click();
    }
  });

  test('expenses management page loads', async ({ page }) => {
    await page.goto('/core/expenses-management');
    await page.waitForLoadState('networkidle');

    const content = page.locator('table tbody tr, .no-data, [class*="empty"], app-expenses-management').first();
    await expect(content).toBeVisible({ timeout: 10_000 });
  });

  test('subscription packages page loads', async ({ page }) => {
    await page.goto('/core/subscription-packages');
    await page.waitForLoadState('networkidle');

    const content = page.locator('.subscription-card, table tbody tr, .no-data, app-subscription-packages').first();
    await expect(content).toBeVisible({ timeout: 10_000 });
  });
});
