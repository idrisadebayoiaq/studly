#!/usr/bin/env node
import { spawnSync } from 'node:child_process';

function run(label, command, args, { optional = false } = {}) {
  console.log(`\n▶ ${label}`);
  const result = spawnSync(command, args, { stdio: 'inherit', shell: true });
  if (result.status !== 0) {
    if (optional) {
      console.warn(`⚠ ${label} skipped or failed (optional until deps are installed)`);
      return;
    }
    console.error(`✗ ${label} failed`);
    process.exit(result.status ?? 1);
  }
  console.log(`✓ ${label}`);
}

run('TypeScript check', 'npx', ['tsc', '--noEmit']);
run('Lint', 'npx', ['expo', 'lint'], { optional: true });
run('GPA verification', 'node', ['scripts/verify-gpa.mjs']);
run('Vault crypto verification', 'node', ['scripts/verify-vault-crypto.mjs']);
run('Media safety verification', 'node', ['scripts/verify-media-safety.mjs']);
run('Theme contrast verification', 'node', ['scripts/verify-theme.mjs']);
console.log('\nRelease gate passed.');
