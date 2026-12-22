import { policeFormHtml, printableIdNumber } from './police-form';

describe('police verification form', () => {
  it('masks Aadhaar but keeps other ID numbers', () => {
    expect(printableIdNumber('AADHAR', '1234 5678 9012')).toBe('XXXX XXXX 9012');
    expect(printableIdNumber('PASSPORT', 'N1234567')).toBe('N1234567');
  });

  it('escapes tenant text', () => {
    const html = policeFormHtml({ fullName: '<img src=x onerror=alert(1)>' }, {});
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });
});
