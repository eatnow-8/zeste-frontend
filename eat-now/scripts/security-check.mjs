#!/usr/bin/env node
/**
 * Frontend security gate. Used by the pre-commit hook (staged files) and CI (whole tree).
 *
 *   node scripts/security-check.mjs --staged            files in the commit
 *   node scripts/security-check.mjs --all               every tracked file under eat-now/
 *   node scripts/security-check.mjs --all --update-baseline
 *
 * Findings that already existed are listed in scripts/security-baseline.json and do not fail the run;
 * anything new does. Silence one line on purpose with a comment: `security-ok: <reason>` (same or previous line).
 */
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const BASELINE = join(HERE, 'security-baseline.json');
const git = cmd => execSync(`git ${cmd}`, { cwd: APP, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const ROOT = git('rev-parse --show-toplevel').trim();

const args = new Set(process.argv.slice(2));
const mode = args.has('--staged') ? 'staged' : 'all';

/* ---------- which files ---------- */
function files() {
  const out = mode === 'staged'
    ? git('diff --cached --name-only --diff-filter=ACMR')
    : git('ls-files --full-name');
  return out.split('\n').map(s => s.trim()).filter(Boolean)
    .map(f => ({ rel: f, abs: join(ROOT, f) }))
    .filter(f => relative(APP, f.abs) && !relative(APP, f.abs).startsWith('..') && existsSync(f.abs));
}

/* ---------- rules ---------- */
const SKIP_DIRS = /(^|\/)(node_modules|dist|coverage|\.angular|e2e|tmp)\//;
const TEXT = /\.(ts|js|mjs|html|json|ya?ml|env|properties|conf|template|scss|css|md|sh)$|(^|\/)Dockerfile$|(^|\/)\.env/;
const SPEC = /\.(spec|test)\.ts$|(^|\/)(e2e|testing)\//;

const BLOCKED_FILES = [
  [/(^|\/)\.env(\.(?!example|sample|template)[^/]+)?$/, 'Environment file with secrets must not be committed'],
  [/\.(pem|key|p12|pfx|jks|keystore)$/i, 'Private key / keystore must not be committed'],
  [/(^|\/)(id_rsa|id_ed25519|credentials\.json|service-account[^/]*\.json)$/i, 'Credential file must not be committed'],
];

const SECRETS = [
  ['private-key', /-----BEGIN (RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/],
  ['aws-access-key', /\bAKIA[0-9A-Z]{16}\b/],
  ['razorpay-live-key', /\brzp_live_[A-Za-z0-9]{8,}\b/],
  ['razorpay-key-secret', /razorpay[_-]?(key[_-]?)?secret['"]?\s*[:=]\s*['"][A-Za-z0-9]{16,}['"]/i],
  ['jwt', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ['slack-token', /\bxox[baprs]-[A-Za-z0-9-]{10,}/],
  ['github-token', /\bgh[pousr]_[A-Za-z0-9]{30,}\b/],
  ['google-api-key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['hardcoded-credential', /\b(password|passwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token|private[_-]?key)\b['"]?\s*[:=]\s*['"][^'"\s]{12,}['"]/i],
];
const KEY_NAME_VALUE = /['"][a-z][a-z0-9_.:-]*['"]\s*[,;]?\s*(\/\/.*)?$/; // 'zeste_access_token' is a storage key name, not a secret
const PLACEHOLDER = /(example|sample|changeme|change-me|placeholder|your[_-]|<[^>]+>|\$\{|xxxx|\*{4,}|test|dummy|mock|fake|localhost|process\.env|environment\.)/i;

const CODE = [
  ['no-eval', /\b(eval|new Function)\s*\(/, 'eval / new Function runs arbitrary strings as code'],
  ['no-implied-eval', /\bset(Timeout|Interval)\s*\(\s*['"`]/, 'setTimeout/setInterval with a string is eval'],
  ['no-document-write', /\bdocument\.write(ln)?\s*\(/, 'document.write injects unsanitised HTML'],
  ['no-bypass-sanitizer', /\bbypassSecurityTrust(Html|Script|Style|Url|ResourceUrl)\b/, 'bypassSecurityTrust* disables Angular XSS protection'],
  ['no-innerhtml-assign', /\.(innerHTML|outerHTML)\s*(\+?=)(?!=)/, 'Assigning innerHTML bypasses Angular sanitising'],
  ['no-insert-adjacent-html', /\.insertAdjacentHTML\s*\(/, 'insertAdjacentHTML injects raw HTML'],
  ['no-token-in-local-storage', /localStorage\.setItem\(\s*['"`][^'"`]*(token|jwt|password|secret)[^'"`]*['"`]/i, 'Never keep tokens or passwords in localStorage'],
  ['no-debugger', /^\s*debugger\s*;?\s*$/, 'debugger statement'],
  ['no-console-sensitive', /console\.(log|info|debug)\([^)]*(token|password|otp|secret|authorization)/i, 'Do not log credentials or tokens'],
  ['no-plain-http', /['"`]http:\/\/(?!localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|www\.w3\.org|schemas\.|\$\{)[^'"`\s]+/, 'Plain http:// URL; use https://'],
  ['no-wildcard-postmessage', /postMessage\([^)]*,\s*['"`]\*['"`]\s*\)/, 'postMessage with "*" target origin'],
];
const TEMPLATE = [
  ['no-innerhtml-binding', /\[(innerHTML|outerHTML)\]\s*=/, 'Binding to [innerHTML]; make sure the value is not user text (Angular sanitises, but review)'],
  ['no-javascript-url', /(href|src)\s*=\s*["']\s*javascript:/i, 'javascript: URL'],
  ['no-inline-handler', /\son(click|error|load|mouseover)\s*=\s*["']/i, 'Inline event handler attribute (breaks CSP, XSS risk)'],
];

/* ---------- scan ---------- */
const findings = [];
const add = (file, line, rule, msg, text) =>
  findings.push({ file, line, rule, msg, key: `${file}|${rule}|${createHash('sha1').update(text.trim()).digest('hex').slice(0, 12)}`, text: text.trim().slice(0, 140) });

for (const { rel, abs } of files()) {
  if (SKIP_DIRS.test(rel)) continue;
  for (const [re, msg] of BLOCKED_FILES) if (re.test(rel)) add(rel, 0, 'blocked-file', msg, rel);
  if (!TEXT.test(rel) || statSync(abs).size > 2_000_000) continue;
  if (/package-lock\.json$|security-baseline\.json$|scripts\/security-check\.mjs$/.test(rel)) continue;
  const lines = readFileSync(abs, 'utf8').split(/\r?\n/);
  const isCode = /\.(ts|js|mjs)$/.test(rel) && !SPEC.test(rel);
  const isTpl = /\.html$/.test(rel);
  const isI18n = /assets\/i18n\//.test(rel);
  lines.forEach((text, i) => {
    if (/security-ok:/.test(text) || (i > 0 && /security-ok:/.test(lines[i - 1]))) return;
    if (!isI18n && !SPEC.test(rel)) {
      for (const [rule, re] of SECRETS) {
        const m = re.exec(text);
        if (m && !PLACEHOLDER.test(text) && !(rule === 'hardcoded-credential' && KEY_NAME_VALUE.test(text))) add(rel, i + 1, `secret:${rule}`, 'Possible secret in source', text.replace(m[0], m[0].slice(0, 6) + '…'));
      }
    }
    if (isCode) for (const [rule, re, msg] of CODE) if (re.test(text)) add(rel, i + 1, rule, msg, text);
    if (isTpl) for (const [rule, re, msg] of TEMPLATE) if (re.test(text)) add(rel, i + 1, rule, msg, text);
  });
}

/* ---------- baseline ---------- */
if (args.has('--update-baseline')) {
  writeFileSync(BASELINE, JSON.stringify([...new Set(findings.map(f => f.key))].sort(), null, 1) + '\n');
  console.log(`Baseline written: ${findings.length} existing finding(s) accepted.`);
  process.exit(0);
}
const known = new Set(existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : []);
const fresh = findings.filter(f => !known.has(f.key));

if (fresh.length) {
  console.error(`\n✖ Security check failed: ${fresh.length} new finding(s)\n`);
  for (const f of fresh) console.error(`  ${f.file}${f.line ? ':' + f.line : ''}  [${f.rule}]  ${f.msg}\n      ${f.text}`);
  console.error('\nFix them, or if a line is safe on purpose add a comment: // security-ok: <reason>\n');
  process.exit(1);
}
console.log(`✔ Security check passed (${mode}; ${findings.length - fresh.length} known baseline finding(s) not re-reported)`);
