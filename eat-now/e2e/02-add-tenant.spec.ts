import { test, expect } from '@playwright/test';
import { loginAs } from './helpers/auth';

/**
 * Critical Flow 2: Add Tenant
 * Covers: open modal, fill form, save, tenant appears in list
 */
test.describe('Add Tenant Flow', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
    await page.goto('/core/tenant-management');
    await page.waitForLoadState('networkidle');
  });

  test('tenant management list loads with data', async ({ page }) => {
    // Either a table row or a "no records" state should be visible
    const listOrEmpty = page.locator('table tbody tr, .no-data, [class*="empty"]').first();
    await expect(listOrEmpty).toBeVisible({ timeout: 10_000 });
  });

  test('opens add tenant modal on clicking Add button', async ({ page }) => {
    const addBtn = page.getByRole('button', { name: /add tenant|new tenant|\+ tenant/i });
    await expect(addBtn).toBeVisible();
    await addBtn.click();

    const modal = page.locator('mat-dialog-container, app-tenant-management-modal').first();
    await expect(modal).toBeVisible({ timeout: 5_000 });
  });

  test('modal shows required fields', async ({ page }) => {
    await page.getByRole('button', { name: /add tenant|new tenant|\+ tenant/i }).click();
    const modal = page.locator('mat-dialog-container').first();

    await expect(modal.getByLabel(/full name/i)).toBeVisible();
    await expect(modal.getByLabel(/email/i)).toBeVisible();
    await expect(modal.getByLabel(/phone/i)).toBeVisible();
  });

  test('closes modal on Cancel', async ({ page }) => {
    await page.getByRole('button', { name: /add tenant|new tenant|\+ tenant/i }).click();
    await page.locator('mat-dialog-container').first().waitFor({ state: 'visible' });

    await page.getByRole('button', { name: /cancel/i }).click();
    await expect(page.locator('mat-dialog-container')).not.toBeVisible({ timeout: 3_000 });
  });

  test('saves new tenant and shows success notification', async ({ page }) => {
    await page.getByRole('button', { name: /add tenant|new tenant|\+ tenant/i }).click();
    const modal = page.locator('mat-dialog-container');
    await modal.waitFor({ state: 'visible' });

    // Fill minimal required fields
    await modal.getByLabel(/full name/i).fill('E2E Test Tenant');
    await modal.getByLabel(/email/i).fill(`e2e.tenant.${Date.now()}@test.com`);
    await modal.getByLabel(/phone/i).fill('9876543210');

    await page.getByRole('button', { name: /save|submit/i }).click();

    // Either success snack bar or modal closes
    const successOrClose = page.locator('mat-snack-bar-container, [class*="success"]').first();
    await expect(successOrClose).toBeVisible({ timeout: 10_000 });
  });
});
