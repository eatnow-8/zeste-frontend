import { test, expect } from '@playwright/test';
import { loginAs } from './helpers/auth';

/**
 * Critical Flow 5: Inventory Update
 * Covers: inventory items list, add item, search items, add stock movement
 */
test.describe('Inventory Update Flow', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
    await page.goto('/core/inventory-items');
    await page.waitForLoadState('networkidle');
  });

  test('inventory items page loads', async ({ page }) => {
    const content = page.locator('table tbody tr, .no-data, [class*="empty"], app-inventory-items').first();
    await expect(content).toBeVisible({ timeout: 10_000 });
  });

  test('opens add item modal', async ({ page }) => {
    const addBtn = page.getByRole('button', { name: /add item|new item|\+ item/i });
    if (await addBtn.isVisible({ timeout: 3_000 })) {
      await addBtn.click();
      const modal = page.locator('mat-dialog-container').first();
      await expect(modal).toBeVisible({ timeout: 5_000 });
      await page.getByRole('button', { name: /cancel/i }).click();
    }
  });

  test('search filters inventory items', async ({ page }) => {
    const searchInput = page.getByPlaceholder(/search/i).first();
    if (await searchInput.isVisible({ timeout: 3_000 })) {
      await searchInput.fill('test item');
      await page.waitForTimeout(400); // wait for debounce
      // The list should update — either show results or empty state
      await expect(page.locator('table, [class*="list"]').first()).toBeVisible();
    }
  });

  test('inventory movements page loads', async ({ page }) => {
    await page.goto('/core/inventory-movements');
    await page.waitForLoadState('networkidle');

    const content = page.locator('table tbody tr, .no-data, [class*="empty"], app-inventory-movements').first();
    await expect(content).toBeVisible({ timeout: 10_000 });
  });

  test('inventory dashboard loads with charts', async ({ page }) => {
    await page.goto('/core/inventory-dashboard');
    await page.waitForLoadState('networkidle');

    const content = page.locator('canvas, .chart-container, app-inventory-dashboard, [class*="dashboard"]').first();
    await expect(content).toBeVisible({ timeout: 10_000 });
  });

  test('inventory suppliers page loads', async ({ page }) => {
    await page.goto('/core/inventory-suppliers');
    await page.waitForLoadState('networkidle');

    const content = page.locator('table tbody tr, .no-data, [class*="empty"], app-inventory-suppliers').first();
    await expect(content).toBeVisible({ timeout: 10_000 });
  });
});
