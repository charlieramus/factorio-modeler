/* Says what is inside a blueprint string saved in a text file: node tools/read_blueprint.js my-blueprint.txt */
import { readFileSync } from 'node:fs';
import { fromString, modern } from '../src/blueprint.js';
const file = process.argv[2]; if (!file) { console.log('Give it a text file: node tools/read_blueprint.js my-blueprint.txt'); process.exit(1); }
const r = await fromString(readFileSync(file, 'utf8')); if (r.error) { console.log(r.error); process.exit(1); }
for (const f of r.found) {
  const { blueprint, updated, old } = modern(f.blueprint), count = new Map(); for (const e of Array.isArray(blueprint.entities) ? blueprint.entities : []) { const k = e?.name + (e?.recipe ? ` (${e.recipe})` : ''); count.set(k, (count.get(k) || 0) + 1); }
  console.log(`\n${[...f.books, f.label].map(v => v || 'no name').join(' > ')}: ${f.count} buildings, Factorio ${f.version?.join('.') || 'version unknown'}${updated ? ', names and directions updated' : ''}${old.length ? '; still in the old form: ' + old.join(', ') : ''}`);
  for (const [k, v] of [...count].sort((a, b) => b[1] - a[1])) console.log(String(v).padStart(6), k);
}
