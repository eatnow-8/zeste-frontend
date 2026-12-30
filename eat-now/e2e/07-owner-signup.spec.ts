import { test, expect, Page } from '@playwright/test';

/** Owner sign-up and admin approval against a mocked server: screen wiring only, no login and no live data. */
const TERMS = { version: 1, title: 'Business Acknowledgement', subtitle: '', declaration: '', sections: [{ heading: 'A', body: 'B' }] };

async function mockServer(page: Page, extra: Record<string, unknown> = {}): Promise<Record<string, any>> {
  const sent: Record<string, any> = {};
  await page.routeWebSocket(/onehostel\.in/, () => {});
  await page.route(/onehostel\.in|\/(uam|zestecore|communication|subscriptioncore)\//, async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() !== 'POST') return route.fulfill({ status: 204 });
    if (path.startsWith('/communication/notifications')) return route.fulfill({ json: path.endsWith('count') ? 0 : [] });
    sent[path] = request.postDataJSON();
    const data: Record<string, unknown> = {
      '/zestecore/signup/otp/verify': { token: 'tok-1' },
      '/zestecore/signup/acknowledgement': TERMS,
      ...extra
    };
    await route.fulfill({ json: { success: true, status: 200, data: data[path] ?? {} } });
  });
  return sent;
}

test('a new owner registers and is told the password follows approval', async ({ page }) => {
  const sent = await mockServer(page);
  await page.goto('/auth/login');
  await page.getByRole('link', { name: 'Register your hostel' }).click();
  await expect(page.getByText('For hostel owners only.')).toBeVisible(); // tenants can open this page too

  const field = (name: string) => page.locator(`[formcontrolname="${name}"]`);
  await field('fullName').fill('Asha Rao');
  await field('email').fill('asha@example.com');
  await page.getByRole('button', { name: 'Verify Email' }).click();
  for (let i = 0; i < 6; i++) await page.locator(`#otp-input-${i}`).fill(String(i + 1));
  await page.locator('mat-dialog-container').getByRole('button', { name: /verify/i }).click();
  await field('phone').fill('9876543210');
  await page.getByRole('button', { name: 'Continue' }).click();

  await field('hostelName').fill('Asha Residency');
  await field('hostelType').click();
  await page.getByRole('option').first().click();
  await field('addressLine1').fill('12 Station Road');
  await field('city').fill('Warangal');
  await field('state').click();
  await page.getByRole('option', { name: 'Telangana' }).click();
  await field('pincode').fill('506002');
  await page.getByRole('button', { name: 'Continue' }).click();

  await field('propertyType').click();
  await page.getByRole('option').first().click();
  const terms = page.getByRole('checkbox', { name: /I agree to the/ });
  const submit = page.getByRole('button', { name: 'Send for approval' });
  await expect(terms).not.toBeChecked();
  await expect(submit).toBeDisabled();
  await page.locator('.terms-acceptance').click({ position: { x: 10, y: 10 } });
  await page.locator('mat-dialog-container').getByRole('button', { name: /agree/i }).click();
  await expect(terms).toBeChecked(); // the box and the button agree
  await expect(submit).toBeEnabled();
  await page.locator('.terms-acceptance').screenshot({ path: 'test-results/terms-ticked.png' });
  await page.getByRole('button', { name: 'Send for approval' }).click();

  await expect(page.getByText('Application sent')).toBeVisible();
  expect(sent['/zestecore/signup/apply'].requestObject).toMatchObject(
    { token: 'tok-1', ownerEmail: 'asha@example.com', hostelName: 'Asha Residency', acknowledgementVersion: 1 });
  expect(sent['/zestecore/onboarding/create']).toBeUndefined();
});

test('the platform admin reviews an application and approves it', async ({ page }) => {
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const token = `${b64({ alg: 'HS256' })}.${b64({ sub: 'ceo', clientId: 'zeste07as', roles: ['CEO'], iat: now, exp: now + 3600 })}.x`;
  await page.addInitScript(t => {
    sessionStorage.setItem('zeste_access_token', t);
    sessionStorage.setItem('zeste_user_session', JSON.stringify(
      { username: 'ceo', token: t, roles: ['CEO'], clientId: 'zeste07as', permissions: [], expiresAt: new Date(Date.now() + 3600000) }));
    localStorage.setItem('oh-tour-done:ceo:app', '1');
  }, token);
  const sent = await mockServer(page, {
    '/zestecore/applications/all': [{
      id: 'a1', email: 'asha@example.com', status: 'PENDING', submittedAt: '2026-12-24T10:00:00',
      details: { ownerFullName: 'Asha Rao', hostelName: 'Asha Residency', city: 'Warangal' }
    }]
  });

  await page.goto('/core/hostel-applications');
  await page.getByText('Review profile').click();
  await expect(page.getByText('Asha Rao')).toBeVisible();
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await page.locator('mat-dialog-container').getByRole('button', { name: 'Approve' }).click();

  await expect.poll(() => sent['/zestecore/applications/approve']?.requestObject).toEqual({ id: 'a1' });
});
