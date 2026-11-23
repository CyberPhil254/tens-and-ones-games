// The checks of accounts and sync, against a local Supabase started from supabase/migrations/:
//   1. the two-account security test, supabase/tests/two_accounts.sql: every row must say ok
//   2. the app built with the local server's address and public key
//   3. the browser tests in e2e-accounts/
// Needs Docker. `npm run e2e` runs this after the device-only browser tests; `npm run check` runs both.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(app, '..');
const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { cwd: app, stdio: 'inherit', ...opts });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
const supabase = (...args) => ['supabase', ...args, '--workdir', root];

// Only what the app uses: the database, sign-in, the API in front of them, and a mailbox that keeps every email it is sent.
console.log('accounts: starting the local Supabase');
// Its ports (54321 to 54324) lie in the range the system also hands out for outgoing connections, so one can be
// taken for a moment, above all straight after the long browser run. Then the start fails with "address already
// in use": stop what did come up, wait, and start again. Any other failure still ends the check after three tries.
const starting = supabase('start', '-x', 'realtime,storage-api,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor');
for (let attempt = 1; ; attempt++) {
  const r = spawnSync('npx', starting, { cwd: app, stdio: ['ignore', 'ignore', 'inherit'] });
  if (r.status === 0) break;
  if (attempt === 3) process.exit(r.status ?? 1);
  console.log(`accounts: the local Supabase did not start (try ${attempt} of 3), trying again`);
  spawnSync('npx', supabase('stop'), { cwd: app, stdio: 'ignore' });
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10_000);
}
const status = JSON.parse(execFileSync('npx', supabase('status', '-o', 'json'), { cwd: app, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
if (!status.API_URL || !status.PUBLISHABLE_KEY) throw new Error('the local Supabase did not say where it is');

console.log('accounts: the two-account security test');
const out = execFileSync('docker', ['exec', '-i', 'supabase_db_tens-and-ones', 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At', '-F', '|'], {
  input: readFileSync(resolve(root, 'supabase/tests/two_accounts.sql')), encoding: 'utf8',
});
const rows = out.split('\n').filter((l) => /^\d+\|/.test(l)).map((l) => l.split('|'));
const failed = rows.filter((r) => r[2] !== 't');
for (const r of rows) console.log(`  ${r[2] === 't' ? 'ok  ' : 'FAIL'} ${r[1]}${r[2] === 't' ? '' : `: ${r[3]}`}`);
if (rows.length < 21 || failed.length) {
  console.error(`accounts: the security test failed (${rows.length - failed.length} of ${rows.length} ok, at least 21 expected)`);
  process.exit(1);
}
console.log(`accounts: ${rows.length} of ${rows.length} ok`);

// The public key only. The secret key the local server also has is never read here.
console.log('accounts: building the app with the local server’s address');
run('npx', ['vite', 'build', '--outDir', 'dist-accounts', '--logLevel', 'warn'], { env: { ...process.env, VITE_SUPABASE_URL: status.API_URL, VITE_SUPABASE_ANON_KEY: status.PUBLISHABLE_KEY, VITE_RESEND_SECONDS: '3' } });

console.log('accounts: the browser tests');
run('npx', ['playwright', 'test', '-c', 'playwright.accounts.config.ts', '--trace', 'off', ...process.argv.slice(2)]);
