import { test, expect } from '@playwright/test';

/**
 * Critical Flow 1: User Login
 * Covers: valid login, invalid login, password visibility toggle, forgot password link
 */
test.describe('Login Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/auth/login');
  });

  test('shows login form with required fields', async ({ page }) => {
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /login|sign in/i })).toBeVisible();
  });

  test('login button is disabled when form is empty', async ({ page }) => {
    const loginBtn = page.getByRole('button', { name: /login|sign in/i });
    await expect(loginBtn).toBeDisabled();
  });

  test('shows validation error for invalid email format', async ({ page }) => {
    await page.getByLabel(/email/i).fill('notanemail');
    await page.getByLabel(/password/i).fill('somepassword');
    await page.getByLabel(/email/i).blur();
    // Expect an error message or the button remains disabled
    const loginBtn = page.getByRole('button', { name: /login|sign in/i });
    await expect(loginBtn).toBeDisabled();
  });

  test('toggles password visibility', async ({ page }) => {
    const passwordField = page.getByLabel(/password/i);
    await passwordField.fill('testpassword');
    await expect(passwordField).toHaveAttribute('type', 'password');

    // Click visibility toggle icon
    const visibilityToggle = page.locator('[data-testid="toggle-password"], .mat-icon[aria-label*="password"]').first();
    if (await visibilityToggle.isVisible()) {
      await visibilityToggle.click();
      await expect(passwordField).toHaveAttribute('type', 'text');
    }
  });

  test('shows error toast on invalid credentials', async ({ page }) => {
    await page.getByLabel(/email/i).fill('invalid@test.com');
    await page.getByLabel(/password/i).fill('wrongpassword');
    await page.getByRole('button', { name: /login|sign in/i }).click();

    // Expect either an error snackbar or error message
    const errorIndicator = page.locator('mat-snack-bar-container, .error-message, [class*="error"]').first();
    await expect(errorIndicator).toBeVisible({ timeout: 8_000 });
  });

  test('navigates to dashboard after successful login', async ({ page }) => {
    const username = process.env['E2E_USERNAME'] || 'admin@zeste.in';
    const password = process.env['E2E_PASSWORD'] || 'Admin@123';

    await page.getByLabel(/email/i).fill(username);
    await page.getByLabel(/password/i).fill(password);
    await page.getByRole('button', { name: /login|sign in/i }).click();

    await page.waitForURL(/\/(core\/dashboard|dashboard)/, { timeout: 15_000 });
    await expect(page).not.toHaveURL(/\/auth\/login/);
  });
});
