/** Pełna lokalna kontrola repozytorium, taka sama na Windows i Linux. */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const install = process.argv.includes('--install');
const skipE2E = process.argv.includes('--skip-e2e');
const flags = new Set(['--install', '--skip-e2e']);
if (process.argv.slice(2).some((arg) => !flags.has(arg))) {
  console.error('Użycie: node scripts/check.mjs [--install] [--skip-e2e]');
  process.exit(2);
}

function run(folder, command, args, env = {}) {
  console.log(`\n[${folder}] ${command} ${args.join(' ')}`);
  const result = spawnSync(command, args, {
    cwd: path.join(root, folder), stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, ...env },
  });
  if (result.error || result.status !== 0) {
    console.error('Kontrola zatrzymana. Popraw powyższy błąd przed publikacją.');
    process.exit(result.status ?? 1);
  }
}

run('api', 'uv', ['sync', '--frozen']);
run('.', 'node', ['--test', 'scripts/test-contrast.mjs']);
run('api', 'uv', ['run', 'pytest', '-q'], { APP_ENV: 'test', ADMIN_TOKEN: 'dev', DATABASE_URL: 'sqlite://:memory:' });
run('api', 'uv', ['run', 'python', 'scripts/export_openapi.py'], { APP_ENV: 'development', ADMIN_TOKEN: 'dev' });
for (const folder of ['admin', 'mobile']) {
  if (install) run(folder, 'npm', ['ci']);
  run(folder, 'npm', ['run', 'codegen']);
}
run('.', 'git', ['diff', '--exit-code', '--', 'admin/openapi.json',
  'admin/src/api/model', 'admin/src/api/generated', 'mobile/src/api/model', 'mobile/src/api/generated']);
run('admin', 'npm', ['run', 'lint']);
run('admin', 'npm', ['run', 'build']);
if (!skipE2E) run('admin', 'npm', ['run', 'e2e']);
run('mobile', 'npm', ['run', 'lint']);
run('mobile', 'npm', ['test']);
run('mobile', 'npx', ['tsc', '--noEmit']);
run('mobile', 'npm', ['run', 'build:web']);
if (!skipE2E) run('mobile', 'npm', ['run', 'e2e']);
console.log(`\nKontrola zakończona poprawnie.${skipE2E ? ' UWAGA: pominięto E2E na jawne żądanie.' : ''}`);
