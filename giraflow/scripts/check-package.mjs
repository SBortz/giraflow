/**
 * Checks what npm run build has made: the version, and that every example fits the schema that comes with it
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const cli = new URL('dist/server/server/index.js', root).pathname;
const run = (...args) => execFileSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
let failed = false;
const check = (what, ok) => {
  console.log(`${ok ? '✓' : '✗'} ${what}`);
  failed ||= !ok;
};

const { version } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
check(`giraflow --version says ${version}`, run('--version').trim() === version);

const examples = new URL('../example-giraflows/', root);
for (const file of readdirSync(examples).filter(f => f.endsWith('.giraflow.json'))) {
  let output;
  try {
    output = run('view', new URL(file, examples).pathname, '--validate', '-v', 'table');
  } catch (error) {
    output = String(error.stdout);
  }
  check(`${file} fits the schema`, output.includes('Schema validation passed'));
  check(`${file} has no wrong references`, !output.includes('hint(s)'));
}
process.exit(failed ? 1 : 0);
