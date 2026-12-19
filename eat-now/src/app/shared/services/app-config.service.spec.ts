import { APP_CONFIG_STORAGE_KEY, AppConfigService, DEFAULT_APP_CONFIG, isVersionHigher } from './app-config.service';

describe('isVersionHigher', () => {
  it('compares dotted versions numerically', () => {
    expect(isVersionHigher('1.10.0', '1.9.9')).toBeTrue();
    expect(isVersionHigher('1.0.0', '1.0.0')).toBeFalse();
    expect(isVersionHigher('1.0', '1.0.1')).toBeFalse();
    expect(isVersionHigher(undefined, '1.0.0')).toBeFalse();
  });
});

describe('AppConfigService fallback', () => {
  afterEach(() => localStorage.removeItem(APP_CONFIG_STORAGE_KEY));

  it('uses defaults when nothing is cached and the call fails', async () => {
    localStorage.removeItem(APP_CONFIG_STORAGE_KEY);
    spyOn(window, 'fetch').and.returnValue(Promise.reject(new Error('timeout')));
    const svc = new AppConfigService();
    await svc.init();
    expect(svc.config.appName).toBe(DEFAULT_APP_CONFIG.appName);
    expect(svc.config.maintenance.enabled).toBeFalse();
  });

  it('keeps the cached copy when the call fails', async () => {
    localStorage.setItem(APP_CONFIG_STORAGE_KEY, JSON.stringify({ ...DEFAULT_APP_CONFIG, appName: 'Cached PG' }));
    spyOn(window, 'fetch').and.returnValue(Promise.resolve(new Response('', { status: 504 })));
    const svc = new AppConfigService();
    await svc.init();
    expect(svc.config.appName).toBe('Cached PG');
  });
});

describe('AppConfigService.assetUrl', () => {
  it('prefixes relative paths and leaves absolute URLs alone', () => {
    const svc = new AppConfigService();
    expect(svc.assetUrl(undefined)).toBeUndefined();
    expect(svc.assetUrl('https://cdn.test/a.png')).toBe('https://cdn.test/a.png');
    expect(svc.assetUrl('/zestecore/app-config/asset/logo?v=2')).toContain('/zestecore/app-config/asset/logo?v=2');
  });
});
