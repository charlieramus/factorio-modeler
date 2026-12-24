/* Puts the website online: tests and build side by side, then the upload. Stops at the first thing that fails, so the live site stays as it was. */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('..', import.meta.url));
const env = { ...process.env, SITE_URL: 'https://factoriomodeler.com/', WRANGLER_HIDE_BANNER: 'true' };
const run = command => new Promise((done, fail) => {
  let said = '';
  const child = spawn(command, { cwd, env, shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const out of [child.stdout, child.stderr]) out.on('data', d => { said += d; });
  child.on('error', fail);
  child.on('close', code => code ? fail(new Error(`"${command}" failed:\n${said}`)) : done(said));
});

try {
  for (const f of ['icons.json', 'icons.webp']) if (!existsSync(new URL(`../src/generated/${f}`, import.meta.url))) throw new Error(`src/generated/${f} is missing, so the site would lose its icons. See Icons in the README.`);
  console.log('Testing and building...');
  await Promise.all([run('npm test'), run('npm run build')]);
  console.log('Uploading...');
  await run('npx --yes wrangler@4 deploy');
  console.log('Live at https://factoriomodeler.com');
} catch (e) { console.error(`${e.message}\nNot deployed.`); process.exit(1); }
