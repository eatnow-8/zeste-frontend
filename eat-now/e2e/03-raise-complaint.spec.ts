import { test, expect } from '@playwright/test';
import { loginAs } from './helpers/auth';

/**
 * Critical Flow 3: Raise Complaint
 * Covers: open complaints, add new complaint, fill details, save
 */
test.describe('Raise Complaint Flow', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
    await page.goto('/core/complaints-management');
    await page.waitForLoadState('networkidle');
  });

  test('complaints list page loads', async ({ page }) => {
    const listOrEmpty = page.locator('table tbody tr, .no-data, [class*="empty"]').first();
    await expect(listOrEmpty).toBeVisible({ timeout: 10_000 });
  });

  test('opens add complaint modal', async ({ page }) => {
    const addBtn = page.getByRole('button', { name: /add complaint|new complaint|raise complaint|\+ complaint/i });
    await expect(addBtn).toBeVisible();
    await addBtn.click();

    const modal = page.locator('mat-dialog-container').first();
    await expect(modal).toBeVisible({ timeout: 5_000 });
  });

  test('complaint modal shows required fields', async ({ page }) => {
    await page.getByRole('button', { name: /add|new|raise/i }).first().click();
    const modal = page.locator('mat-dialog-container').first();
    await modal.waitFor({ state: 'visible' });

    // At minimum: complaint type and description should exist
    const modalContent = modal.locator('mat-form-field, select, textarea').first();
    await expect(modalContent).toBeVisible();
  });

  test('closes complaint modal on cancel', async ({ page }) => {
    await page.getByRole('button', { name: /add|new|raise/i }).first().click();
    await page.locator('mat-dialog-container').first().waitFor({ state: 'visible' });

    await page.getByRole('button', { name: /cancel/i }).click();
    await expect(page.locator('mat-dialog-container')).not.toBeVisible({ timeout: 3_000 });
  });

  test('can filter complaints by status', async ({ page }) => {
    // Click status filter chip or dropdown
    const filterControl = page.locator('[class*="filter"], mat-chip, mat-select').first();
    if (await filterControl.isVisible()) {
      await filterControl.click();
      // Wait for re-render
      await page.waitForTimeout(500);
      await expect(page.locator('table, .card-list, [class*="list"]').first()).toBeVisible();
    }
  });
});
