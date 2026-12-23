/* Runs every test file at once, with the planner's sweep split into one process per planet. The planet list comes from the data, so none can be missed. */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
const jobs = [['flow.test.js'], ['doc.test.js'], ['share.test.js'], ['target.test.js'], ['stats.test.js'], ['loadout.test.js'], ['raw.test.js'], ['packs.test.js'], ['planets.test.js'], ['sections.test.js'], ['route.test.js'], ...[1, 2, 3].map(k => ['across.test.js', k]), ['totals.test.js'], ...[6, 7, 8, 5, 1, 2, 3, 4].map(k => ['spread.test.js', k]), ['blueprint.test.js'], ['layout.test.js'], ['trace.test.js'], ['carry.test.js'], ['fluid.test.js'], ['throughput.test.js'], ['results.test.js'], ['compare.test.js'], ['builddoc.test.js'], ['check.test.js'], ['buildedit.test.js'], ['buildgroup.test.js'], ['buildset.test.js'], ['store.test.js'], ['paths.test.js', 'factories'], ...[1, 2, 3, 4].map(k => ['paths.test.js', 'shapes', k])];
for (const mode of ['base', 'sa', 'aai', 'kr2']) for (const planet in JSON.parse(readFileSync(new URL(`../src/data/${mode}.json`, import.meta.url), 'utf8')).planets) jobs.push(['solver.test.js', mode + '/' + planet], ...(mode === 'kr2' ? ['1/3', '2/3', '3/3'] : ['1/1']).map(part => ['autobuild.test.js', mode + '/' + planet, part]));
/* The sweeps allocate a lot, so a few workers with roomy young heaps finish sooner than one per core. */
const t0 = Date.now(), total = jobs.length; let failed = 0;
const next = () => { const job = jobs.shift(); if (!job) return Promise.resolve();
  return new Promise(done => { let out = ''; const t = Date.now(); const p = spawn(process.execPath, ['--max-semi-space-size=64', fileURLToPath(new URL(job[0], import.meta.url)), ...job.slice(1)]);
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
    p.on('close', code => { if (code !== 0) failed++; console.log((code === 0 ? 'ok    ' : 'FAILED ') + job.join(' ') + ` ${((Date.now() - t) / 1000).toFixed(1)}s` + '\n' + out.trimEnd().replace(/^/gm, '        ')); done(); }); }).then(next); };
await Promise.all(Array.from({ length: Math.max(1, Math.min(total, Math.floor(cpus().length / 2))) }, next));
console.log(failed ? `${failed} of ${total} test runs FAILED` : `all ${total} test runs passed in ${((Date.now() - t0) / 1000).toFixed(1)}s`); process.exit(failed ? 1 : 0);
