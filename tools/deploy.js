/* Puts the website online: tests and build side by side, then the upload. Stops at the first thing that fails, so the live site stays as it was. */
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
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
  console.log('Testing and building...');
  await Promise.all([run('npm test'), run('npm run build')]);
  const art = readdirSync(new URL('../dist', import.meta.url), { recursive: true }).filter(f => /\.webp$/.test(f));
  const want = process.env.NO_ICONS ? 0 : 1;   // the sheet of game icons and nothing else
  if (art.length !== want) throw new Error(`The build should hold ${want} icon sheet(s) and has ${art.length}. Without one, run tools/build_icons.py first, or set NO_ICONS=1 for text tiles.`);
  if (await run('git ls-files src/generated')) throw new Error('src/generated is in git. The icons must stay out of the public repository.');
  console.log('Uploading...');
  await run('npx --yes wrangler@4 deploy');
  console.log('Live at https://factoriomodeler.com');
} catch (e) { console.error(`${e.message}\nNot deployed.`); process.exit(1); }
