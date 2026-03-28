import { Page } from '@playwright/test';

/** Shared credentials for E2E tests. Override via env vars in CI. */
export const TEST_CREDENTIALS = {
  username: process.env['E2E_USERNAME'] || 'admin@zeste.in',
  password: process.env['E2E_PASSWORD'] || 'Admin@123'
};

/**
 * Log in via the login form and wait for the dashboard to appear.
 * Call this at the start of any test that requires authentication.
 */
export async function loginAs(page: Page, username = TEST_CREDENTIALS.username, password = TEST_CREDENTIALS.password): Promise<void> {
  await page.goto('/auth/login');
  await page.getByLabel(/email/i).fill(username);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole('button', { name: /login|sign in/i }).click();
  // Wait for dashboard route — indicates successful login
  await page.waitForURL(/\/(core\/dashboard|dashboard)/, { timeout: 15_000 });
}

/** Navigate to a route and wait for it to settle. */
export async function navigateTo(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}
