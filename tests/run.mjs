import { execFileSync } from 'node:child_process';
for (const file of ['tools/check.mjs', 'tests/atomic.mjs', 'tests/browser.mjs']) {
  execFileSync(process.execPath, [file], { stdio: 'inherit' });
}
