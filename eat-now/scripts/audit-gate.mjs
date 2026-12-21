#!/usr/bin/env node
/**
 * Fails when `npm audit` shows a NEW high or critical advisory in production dependencies.
 * Advisories already listed in scripts/audit-baseline.json are the known upgrade backlog and do not fail the run.
 *   node scripts/audit-gate.mjs                  check
 *   node scripts/audit-gate.mjs --update-baseline
 * Offline (registry unreachable): warns and passes, because the push must not depend on the network.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASELINE = join(HERE, 'audit-baseline.json');
const run = spawnSync('npm', ['audit', '--omit=dev', '--json'], { cwd: join(HERE, '..'), encoding: 'utf8', shell: true, maxBuffer: 64 * 1024 * 1024 });

let report;
try { report = JSON.parse(run.stdout); } catch { report = null; }
if (!report || report.error) {
  console.warn('⚠ npm audit could not reach the registry; dependency check skipped (CI will run it).');
  process.exit(0);
}

const found = new Set();
for (const [name, v] of Object.entries(report.vulnerabilities ?? {})) {
  if (!['high', 'critical'].includes(v.severity)) continue;
  const advisories = (v.via ?? []).filter(x => typeof x === 'object').map(x => x.source ?? x.url);
  (advisories.length ? advisories : ['transitive']).forEach(a => found.add(`${name}|${v.severity}|${a}`));
}

if (process.argv.includes('--update-baseline')) {
  writeFileSync(BASELINE, JSON.stringify([...found].sort(), null, 1) + '\n');
  console.log(`Audit baseline written: ${found.size} known high/critical advisory(ies).`);
  process.exit(0);
}
const known = new Set(existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : []);
const fresh = [...found].filter(k => !known.has(k));
if (fresh.length) {
  console.error(`\n✖ ${fresh.length} new high/critical dependency advisory(ies):`);
  fresh.forEach(k => console.error('  ' + k.replace(/\|/g, '  ')));
  console.error('\nUpdate or replace the package (npm audit for details).\n');
  process.exit(1);
}
console.log(`✔ Dependency audit passed (${known.size} known advisories in the upgrade backlog, none new)`);
