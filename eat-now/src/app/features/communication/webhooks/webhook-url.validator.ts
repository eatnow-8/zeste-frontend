import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** True when the host is a loopback, private or link-local address the server would refuse. */
export function isPrivateHost(rawHost: string): boolean {
    const host = rawHost.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
    if (!host) return true;
    if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return true;

    const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (v4) {
        const [a, b] = [Number(v4[1]), Number(v4[2])];
        return a === 0 || a === 10 || a === 127
            || (a === 169 && b === 254)
            || (a === 172 && b >= 16 && b <= 31)
            || (a === 192 && b === 168)
            || (a === 100 && b >= 64 && b <= 127);
    }
    if (host.includes(':')) {
        // IPv6 literal: loopback, unspecified, unique-local (fc00::/7), link-local (fe80::/10), mapped IPv4.
        return host === '::1' || host === '::' || /^f[cd][0-9a-f]{2}:/.test(host) || /^fe[89ab][0-9a-f]:/.test(host)
            || host.startsWith('::ffff:');
    }
    // A bare name without a dot (e.g. "intranet") cannot be a public server.
    return !host.includes('.');
}

/**
 * Webhook URLs must be https and point at a public server (the backend rejects anything else).
 * Errors: `httpsRequired`, `invalidUrl`, `privateHost`.
 */
export function publicHttpsUrlValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
        const value = (control.value ?? '').toString().trim();
        if (!value) return null; // `required` reports empty values
        if (!/^https:\/\//i.test(value)) return { httpsRequired: true };
        let url: URL;
        try {
            url = new URL(value);
        } catch {
            return { invalidUrl: true };
        }
        if (url.protocol !== 'https:') return { httpsRequired: true };
        if (url.username || url.password) return { invalidUrl: true };
        if (isPrivateHost(url.hostname)) return { privateHost: true };
        return null;
    };
}
