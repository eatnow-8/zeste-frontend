/**
 * Template preview helpers. Previews are rendered inside `<iframe sandbox srcdoc>` (no scripts,
 * no same-origin access), never with [innerHTML], so stored HTML cannot run in the app.
 */

export function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

const VAR_PATTERN = /\{\{\s*(\w+)\s*\}\}/g;

/** Subject line with sample values, as plain text (bind with {{ }}). */
export function renderSubjectText(subject: string, sample: Record<string, string>): string {
    return (subject || '').replace(VAR_PATTERN, (_: string, key: string) => sample[key] ?? `{{${key}}}`);
}

/** True when the body already looks like HTML markup (email templates usually are). */
function looksLikeHtml(body: string): boolean {
    return /<\/?[a-z][\s\S]*?>/i.test(body);
}

/**
 * Full HTML document for the preview iframe's srcdoc. Sample values are HTML-escaped and bolded;
 * plain-text bodies (SMS, WhatsApp, in-app, or text emails) are escaped and keep their line breaks.
 */
export function buildPreviewDocument(body: string, sample: Record<string, string>, dark = false): string {
    const raw = body || '';
    const html = looksLikeHtml(raw);
    const content = (html ? raw : escapeHtml(raw))
        .replace(VAR_PATTERN, (_: string, key: string) =>
            `<strong>${escapeHtml(sample[key] ?? `{{${key}}}`)}</strong>`);
    const text = html ? content : content.replace(/\r?\n/g, '<br>');
    const fg = dark ? '#e5e7eb' : '#1f2937';
    const bg = dark ? '#1e293b' : '#ffffff';
    return '<!doctype html><html><head><meta charset="utf-8">'
        + '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src https: data:; style-src \'unsafe-inline\'">'
        + `<style>html,body{margin:0;padding:0;background:${bg};color:${fg};}`
        + 'body{font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;font-size:13px;line-height:1.7;'
        + 'word-wrap:break-word;padding:2px;}img{max-width:100%;height:auto;}a{pointer-events:none;}</style>'
        + `</head><body>${text}</body></html>`;
}

/** Sample data used by the "Live preview" panels. */
export const TEMPLATE_SAMPLE_DATA: Record<string, string> = {
    tenant_name: 'Lokesh Kumar',
    amount: '9,500',
    due_date: '30 Apr 2026',
    billing_period: 'April 2026',
    hostel_name: 'Sunrise Boys Hostel',
    room_no: '101',
    pay_link: '#'
};
