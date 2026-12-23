// Fails only when lint errors rise above the stored count, so new ones are blocked while the old ones are paid down.
// After fixing some: node scripts/lint-gate.mjs --update
import { readFileSync, writeFileSync } from 'node:fs';
import { ESLint } from 'eslint';

const file = new URL('./lint-baseline.json', import.meta.url);
const results = await new ESLint().lintFiles(['src/**/*.{ts,html}']);
const count = results.reduce((n, r) => n + r.errorCount + r.warningCount, 0);

if (process.argv.includes('--update')) {
  writeFileSync(file, JSON.stringify({ problems: count }) + '\n');
  console.log(`Lint baseline set to ${count}.`);
} else {
  const { problems } = JSON.parse(readFileSync(file, 'utf8'));
  console.log(`Lint problems: ${count} (baseline ${problems}).`);
  if (count > problems) {
    console.error('New lint problems were added. Run "npx eslint <your files>" and fix them.');
    process.exit(1);
  }
}
