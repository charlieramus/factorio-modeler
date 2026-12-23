/* Repeatable random factories, shared by the tests. */
export function rng(seed) { const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; return { rnd, pick: a => a[Math.floor(rnd() * a.length)] }; }
export function randomGraph(D, size, loops, { rnd, pick }) {
  const makes = {}, uses = {}; D.recipes.forEach(q => { if (q.k === 'barrel') return; q.o.forEach(([i]) => (makes[i] ||= []).push(q)); q.i.forEach(([i]) => (uses[i] ||= []).push(q)); });
  const nodes = [], links = [], have = new Set(), add = q => { const v = { id: 'n' + nodes.length, recipe: q.id, machine: null, limit: rnd() < 0.25 ? +(rnd() * 20).toFixed(2) : null, q }; nodes.push(v); return v; };
  const join = (a, b, item) => { const id = a.id + '>' + b.id + ':' + item; if (!have.has(id)) { have.add(id); links.push({ id, from: a.id, to: b.id, item }); } };
  add(pick(D.recipes)); while (nodes.length < size) { const a = pick(nodes), down = rnd() < 0.5, i = pick(down ? a.q.o : a.q.i.length ? a.q.i : a.q.o)[0], opts = (down ? uses : makes)[i]; if (!opts) { if (rnd() < 0.1) add(pick(D.recipes)); continue; } const b = add(pick(opts)); if (down) join(a, b, i); else if (b.q.o.some(o => o[0] === i)) join(b, a, i); else join(a, b, i); }
  for (let k = 0; k < size; k++) { const a = pick(nodes), i = pick(a.q.o)[0], b = pick(nodes.filter(v => v.q.i.some(q => q[0] === i) && (loops || +v.id.slice(1) > +a.id.slice(1))).concat(null)); if (b) join(a, b, i); }
  return { nodes, links };
}
