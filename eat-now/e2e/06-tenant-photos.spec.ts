import { test, expect, Page } from '@playwright/test';

/**
 * Tenant photo flows against a mocked server: no login, no live data. They cover the screens wiring only;
 * permissions and storage still need a run against a real backend.
 */
const KEY = 'tenants/CLI-1/dosa.png';
const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const TOKEN = `${b64({ alg: 'HS256' })}.${b64({ sub: 't@example.com', clientId: 'CLI-1', roles: ['TENANT'], iat: now, exp: now + 3600 })}.x`;

/** Signs a resident in and answers every server call; returns the bodies the app sent, by path. */
async function asTenant(page: Page): Promise<Record<string, any>> {
  const sent: Record<string, any> = {};
  await page.addInitScript(token => {
    sessionStorage.setItem('zeste_access_token', token);
    sessionStorage.setItem('zeste_client_id', 'CLI-1');
    sessionStorage.setItem('zeste_user_session', JSON.stringify({
      username: 't@example.com', token, roles: ['TENANT'], clientId: 'CLI-1', permissions: [], expiresAt: new Date(Date.now() + 3_600_000)
    }));
    // every guided tour counts as seen, so none covers the buttons
    const read = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) { return key.startsWith('oh-tour-done:') ? '1' : read.call(this, key); };
  }, TOKEN);

  await page.routeWebSocket(/onehostel\.in/, () => {}); // keep the live server out of it
  await page.route(/onehostel\.in|\/(uam|zestecore|communication|subscriptioncore)\//, async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() !== 'POST') return route.fulfill({ status: 204 });
    if (request.headers()['content-type']?.includes('json')) sent[path] = request.postDataJSON();

    // this service answers with bare values, not the usual envelope
    if (path.startsWith('/communication/notifications')) return route.fulfill({ json: path.endsWith('count') ? 0 : [] });

    const list = (records: unknown[]) => ({ records, totalCount: records.length });
    const data: Record<string, unknown> = {
      '/zestecore/hostelmenu/list': list([]),
      '/zestecore/mealtype/list': list([{ id: 'm1', name: 'Breakfast' }]),
      '/zestecore/menuitem/list': list([
        { id: 'i1', mealTypeId: 'm1', itemNameEn: 'Dosa', itemType: 'VEG', imageUrl: KEY, active: true, available: true }
      ]),
      '/zestecore/files/download': { fileName: KEY, content: PIXEL },
      '/zestecore/files/upload': ['tenants/CLI-1/leak.png'],
      '/zestecore/complainttypes/all': list([{ id: 'c1', name: 'Plumbing', active: true }]),
      '/zestecore/complaints/all': list([])
    };
    await route.fulfill({ json: { success: true, status: 200, data: data[path] ?? list([]) } });
  });
  return sent;
}

test('tenant sees the photo of a dish', async ({ page }) => {
  await asTenant(page);
  await page.goto('/core/tenant/menu');
  await expect(page.getByRole('img', { name: 'Dosa' })).toHaveAttribute('src', /^data:image\/png;base64,/);
});

test('tenant raises a complaint with a photo and the photo is sent with it', async ({ page }) => {
  const sent = await asTenant(page);
  page.on('dialog', d => d.accept());
  await page.goto('/core/tenant/complaints');
  await page.getByRole('button', { name: /raise/i }).first().click();
  await page.locator('mat-select[name="complaintType"]').click();
  await page.getByRole('option', { name: 'Plumbing' }).click();
  await page.locator('textarea.mobile-textarea').fill('The bathroom tap has been leaking since this morning.');
  await page.locator('input[type="file"]').setInputFiles({ name: 'leak.png', mimeType: 'image/png', buffer: Buffer.from(PIXEL, 'base64') });
  await page.locator('button.btn-primary-mobile').click();

  await expect.poll(() => sent['/zestecore/complaints/create']?.requestObject?.attachmentNames).toEqual(['tenants/CLI-1/leak.png']);
});
