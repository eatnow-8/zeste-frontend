import { test, expect, Page } from '@playwright/test';

/** Guest check-in and booking without a bed, against a mocked server: screen wiring only, no live data. */
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const TOKEN = `${b64({ alg: 'HS256' })}.${b64({ sub: 'o@example.com', clientId: 'CLI-1', roles: ['SUPER_ADMIN'], iat: now, exp: now + 3600 })}.x`;

async function asOwner(page: Page): Promise<Record<string, any>> {
  const sent: Record<string, any> = {};
  await page.addInitScript(token => {
    const permissions = ['RESIDENTS:VIEW', 'RESIDENTS:CREATE', 'RESIDENTS:EDIT', 'BILLING:VIEW', 'BILLING:APPROVE'];
    sessionStorage.setItem('zeste_access_token', token);
    sessionStorage.setItem('zeste_client_id', 'CLI-1');
    sessionStorage.setItem('zeste_user_session', JSON.stringify({
      username: 'o@example.com', token, roles: ['SUPER_ADMIN'], clientId: 'CLI-1', permissions, expiresAt: new Date(Date.now() + 3_600_000)
    }));
    const read = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) { return key.startsWith('oh-tour-done:') ? '1' : read.call(this, key); };
  }, TOKEN);
  await page.routeWebSocket(/onehostel\.in/, () => {});
  await page.route(/onehostel\.in|\/(uam|zestecore|communication|subscriptioncore)\//, async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() !== 'POST') return route.fulfill({ status: 204 });
    if (request.headers()['content-type']?.includes('json')) sent[path] = request.postDataJSON();
    if (path.startsWith('/communication/notifications')) return route.fulfill({ json: path.endsWith('count') ? 0 : [] });
    const list = (records: unknown[]) => ({ records, totalCount: records.length });
    const data: Record<string, unknown> = {
      '/zestecore/stays/beds': [{ bedId: 'b1', roomNumber: '101', bedNumber: 1, status: 'AVAILABLE', availableFrom: '2027-01-01', reservable: true, advanceAmount: 0, guestRent: 1400, nightlyRate: 350 }],
      '/zestecore/stays/guest/check-in': { tenantId: 't1', ledgerId: 'l1', amount: 700 },
      '/zestecore/payments/offline': { id: 'p1' },
      '/zestecore/reservations/list': list([{ id: 'r1', fullName: 'Asha', phone: '9876543210', reservedFrom: '2027-01-20', holdUntil: '2027-01-23', advanceAmount: 2000, status: 'WAITING', bedNumber: 0 }])
    };
    await route.fulfill({ json: { success: true, status: 200, data: data[path] ?? list([]) } });
  });
  return sent;
}

test('owner checks in a guest for two days and the money is recorded', async ({ page }) => {
  const sent = await asOwner(page);
  await page.goto('/core/tenant/stays');
  await page.getByRole('tab', { name: 'Bed availability' }).click();
  await page.getByRole('button', { name: 'Add guest' }).first().click();
  await page.getByLabel('Name', { exact: true }).fill('Ravi');
  await page.getByLabel('Phone').fill('9000000000');
  await page.getByRole('combobox', { name: 'Gender' }).click();
  await page.getByRole('option', { name: 'Male', exact: true }).click();
  await page.getByLabel('ID number').fill('1234');
  await page.getByLabel('Days').fill('2');
  await expect(page.getByText('To collect: ₹700')).toBeVisible();
  await page.screenshot({ path: 'test-results/guest-check-in.png' });
  await page.getByRole('button', { name: 'Save and collect' }).click();
  await expect.poll(() => sent['/zestecore/payments/offline']?.requestObject).toMatchObject({ ledgerId: 'l1', amount: 700 });
});

test('a booking without a bed shows as waiting and can be given one', async ({ page }) => {
  await asOwner(page);
  await page.goto('/core/tenant/stays');
  await page.getByRole('tab', { name: 'Reservations' }).click();
  await expect(page.getByText('Waiting for bed').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Book without a bed' })).toBeVisible();
  await page.screenshot({ path: 'test-results/bookings.png' });
  await page.getByRole('button', { name: 'Assign bed' }).first().click();
  await expect(page.getByText('Choose a bed for Asha')).toBeVisible();
});
