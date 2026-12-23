/* What belts, chests and machines hold in the open build, and telling the app what comes in from outside. The working out is carry() in trace.js. */
import L from './data/layout-sa.json';
import { DATA, app, change, doc, seal } from './store.js';
import { tell, tellRate } from './builddoc.js';
import { isPipe, itemOf, nameOf, plumbed, seen } from './buildside.js';
import { choose, fitBuild } from './buildview.js';
import { icon } from './icons.js';
import { h, parseLimit, per, rate } from './format.js';
import { carryOf, origins, sourceOf, unknown } from './trace.js';

export const carried = () => carryOf(L, DATA, seen(), doc(), app.mode);
const n = v => v.toLocaleString('en-US'), place = v => `${n(v.x)}, ${n(v.y)}`, name = i => itemOf(i).n, lower = i => name(i).toLowerCase(), LANES = ['Left lane', 'Right lane'], MOST = 40;
const PSEUDO = { smelt: 'something to smelt', science: 'science packs' }, want = i => PSEUDO[i] || lower(i);
const at = k => seen().list[k], go = l => { choose(l[0], l); fitBuild(l, 6); };
const many = l => { const m = new Map(); for (const k of l) m.set(at(k).name, (m.get(at(k).name) || 0) + 1); return [...m].map(([k, c]) => c > 1 ? `${n(c)} × ${nameOf(k)}` : nameOf(k)).slice(0, 3).join(', ') + (m.size > 3 ? ' and more' : ''); };
/* Where a source is, in words. */
const first = s => at(s.list.find(k => isPipe(at(k))) ?? s.list[0]);
const where = s => s.kind === 'pipes' ? `in ${s.net.wells.length ? 'from ' + many(s.net.wells.map(b => b.k)).toLowerCase() : `the pipes at ${place(first(s))}`}`.replace('in from', 'from') : s.kind === 'entrance' ? `comes in at ${place(at(s.list[0]))}` : s.kind === 'chest' ? `in the chest at ${place(at(s.list[0]))}` : s.kind === 'drill' ? `from ${s.list.length > 1 ? n(s.list.length) + ' drills' : 'a drill'}` : s.kind === 'train' ? 'from a train' : 'from outside this blueprint';

/* The items in some places, each with where it began. */
function things(c, places, none) {
  const all = new Map(); for (const p of places) for (const i of c.has[p].keys()) { if (unknown(i) && c.sources[sourceOf(i)].idle) continue; all.has(i) ? all.get(i).push(p) : all.set(i, [p]); }
  const known = [...all].filter(([i]) => !unknown(i)), odd = [...all].filter(([i]) => unknown(i));
  const from = ([i, l]) => { const make = new Set(), src = new Set(); for (const p of l) { const o = origins(c, p, i); o.make.forEach(k => make.add(k)); o.src.forEach(k => src.add(k)); } return { make: [...make], src: [...src].map(k => c.sources[k]) }; };
  const show = (pic, title, note, l) => h('li', {}, h('span', { class: 'pic' }, pic), h('span', {}, l.length ? h('button', { type: 'button', class: 'to', title: 'Show where from', onclick: () => go(l) }, title) : title), h('small', {}, note));
  if (!all.size) return h('p', { class: 'why' }, none);
  return h('ul', { class: 'things' }, known.map(e => { const o = from(e); return show(icon(e[0], name(e[0])), name(e[0]), [o.make.length && 'from ' + many(o.make), ...o.src.slice(0, 2).map(where)].filter(Boolean).join(', '), [...o.make, ...o.src.flatMap(s => s.list)].map(at)); }),
    odd.slice(0, 6).map(([i]) => { const s = c.sources[sourceOf(i)]; return show(h('span', { class: 'icon ask', 'aria-hidden': 'true' }, '?'), i[0] === '~' ? 'Whatever is smelted' : 'Not known', where(s), s.list.map(at)); }), odd.length > 6 && h('li', {}, h('small', {}, `and ${n(odd.length - 6)} more unknown`)));
}

/* ---- saying what comes in ---- */
const names = new Map(); let listOf = '';
/* The names to choose from, for the browser's own list under a text field: items, or fluids for pipes. */
function offer(fluid) { const k = app.mode + fluid; if (listOf === k) return; listOf = k; names.clear(); for (const [i, v] of Object.entries(DATA[app.mode].items)) if (!!v.f === fluid) names.set(v.n.toLowerCase(), i); document.querySelector('#items')?.remove(); document.body.append(h('datalist', { id: 'items' }, [...names.keys()].sort().map(k => h('option', { value: DATA[app.mode].items[names.get(k)].n })))); }
const KEEP = [null, null], lanesOf = s => { const l = s.kind === 'entrance' ? [...KEEP] : [null]; s.lanes.forEach((lane, k) => { l[lane] = s.said[k]; }); return l; };
const put = (s, lanes) => { change(d => tell(d, s.key, lanes)); seal(); };
const guessed = s => { const l = lanesOf(s); s.lanes.forEach((lane, k) => { l[lane] ||= s.guess[k]; }); return l; }, sayable = s => s.kind !== 'other' && !s.idle, open = s => s.guess && s.said.some(v => !v);
const guessText = s => [...new Set(s.guess.flat())].map(lower).join(' and ');
function sayPart(s) {
  const wet = s.kind === 'pipes'; offer(wet); const l = lanesOf(s), two = s.lanes.length > 1, set = (lane, v) => put(s, l.map((o, k) => k === lane ? v : o)), what = wet ? 'What is in these pipes' : s.kind === 'entrance' ? 'What comes in here' : s.kind === 'chest' ? 'What is in it' : s.kind === 'train' ? 'What the train brings' : s.list.length > 1 ? `What these ${n(s.list.length)} drills dig` : 'What it digs';
  const lane = (k, i) => { const said = l[k], label = two ? LANES[k] : what; return h('div', { class: 'say' }, two && h('span', { class: 'by' }, LANES[k]), said && !said.length && h('span', {}, 'Nothing'), (said || []).map(i => h('button', { type: 'button', class: 'chip', 'aria-label': `Take away ${lower(i)}, ${label.toLowerCase()}`, title: 'Take away', onclick: () => set(k, said.length > 1 ? said.filter(o => o !== i) : null) }, h('span', { class: 'pic' }, icon(i, name(i))), name(i), ' ×')),
    h('input', { type: 'text', list: 'items', autocomplete: 'off', spellcheck: 'false', placeholder: wet ? 'Fluid' : said ? 'And…' : 'Item', 'aria-label': `Add ${wet ? 'a fluid' : 'an item'}, ` + label.toLowerCase(), oninput: e => e.target.classList.remove('bad'), onchange: e => { const id = names.get(e.target.value.trim().toLowerCase()); if (!id) { e.target.classList.toggle('bad', !!e.target.value.trim()); return; } set(k, wet ? [id] : [...new Set([...(said || []), id])]); } })); };
  /* How much, for a way in: as much as fits unless a rate is typed. */
  const much = k => { const now = doc().rates?.[s.key]?.[k] ?? null, full = L.buildings[at(s.list[0]).name].s / 2; return h('label', { class: 'say' }, h('span', { class: 'by' }, two ? 'At' : 'At a rate of'), h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', value: now === null ? '' : String(+(now * app.unit).toPrecision(10)), placeholder: `${rate(full)}, all it can`, 'aria-label': `Rate ${per()}, ${two ? LANES[k].toLowerCase() : 'what comes in here'}`, oninput: e => e.target.classList.toggle('bad', parseLimit(e.target.value) === undefined), onchange: e => { const v = parseLimit(e.target.value); if (v === undefined) return; change(d => tellRate(d, s.key, k, v === null ? null : v / app.unit)); seal(); } }), h('span', {}, per())); };
  return [h('h3', {}, what), s.lanes.map((k, i) => [lane(k, i), s.kind === 'entrance' && !(l[k] && !l[k].length) && much(k)]), open(s) && h('p', { class: 'why' }, wet && !s.wants.size ? `A guess: ${guessText(s)}.` : `A guess from what the machines ${wet ? 'on it' : 'after it'} need: ${guessText(s)}.`), (open(s) || !wet || s.said[0]) && h('div', { class: 'acts' }, open(s) && h('button', { type: 'button', class: 'main', onclick: () => put(s, guessed(s)) }, 'Use the guess'), !wet && s.said.some(v => !v) && h('button', { type: 'button', onclick: () => put(s, lanesOf(s).map((v, k) => v || (s.kind !== 'entrance' || s.lanes.includes(k) ? [] : null))) }, s.said.some(Boolean) ? 'Nothing else' : 'Nothing'), s.said.some(Boolean) && h('button', { type: 'button', onclick: () => put(s, null) }, 'Take back'))];
}

/* The fluids of a building: what is in a pipe, or what each of a machine's slots makes or wants. */
function fluids(k) {
  const p = plumbed(), mine = p.at.get(k), v = at(k); if (!mine) return []; const drop = i => icon(i, name(i)), ask = () => h('span', { class: 'icon ask', 'aria-hidden': 'true' }, '?'), li = (pic, t, note) => h('li', {}, h('span', { class: 'pic' }, pic), h('span', {}, t), h('small', {}, note)), own = p.sources.filter(s => mine.some(b => b.net === s.n));
  const inNet = net => { const from = i => { const l = net.makes.filter(b => b.make === i); return l.length ? 'from ' + many(l.map(b => b.k)) : net.said?.includes(i) ? 'as you said' : 'through a pump'; }; return net.has.size ? [...net.has.keys()].map(i => li(drop(i), name(i), from(i))) : [li(ask(), 'Not known', net.wants.size ? `Wanted: ${[...net.wants.keys()].map(lower).join(', ')}` : 'Nothing here fills or empties these pipes')]; };
  if (isPipe(v)) return [...(mine.length > 1 ? mine.flatMap((b, i) => [h('h3', {}, i ? 'After the pump' : 'Before the pump'), h('ul', { class: 'things' }, inNet(p.nets[b.net]))]) : [h('h3', {}, 'Fluid'), h('ul', { class: 'things' }, inNet(p.nets[mine[0].net]))]), ...own.flatMap(sayPart)];
  const used = mine.filter(b => b.make || b.want || b.well), by = new Map(); for (const b of used) { const i = b.make || b.want || '', had = by.get(i + !!b.want); if (!had || !had.joined.length) by.set(i + !!b.want, b); }
  return used.length ? [h('h3', {}, 'Fluids'), h('ul', { class: 'things' }, [...by.values()].map(b => { const i = b.make || b.want, net = p.nets[b.net]; if (!i) return inNet(net); const how = !b.joined.length ? 'Not joined to anything' : b.make ? 'Goes out' : net.has.has(i) ? 'Comes in' : net.has.size ? `Gets ${lower([...net.has.keys()][0])} instead` : net.dim ? 'May come from outside' : 'Nothing here brings it'; return li(drop(i), name(i), how); })), ...own.filter(s => s.net.wells.some(b => b.k === k)).flatMap(sayPart)] : [];
}
/* What the panel adds about the selected building. */
export function holds(v) {
  const c = carried(), k = seen().list.indexOf(v), out = [], b = v.b; if (!b) return out; const own = c.sources.filter(s => s.list.includes(k) && sayable(s));
  if (c.t.nodes.has(k)) { const all = c.t.nodes.get(k), by = l => all.filter((p, i) => c.t.lane[p] === l && (all.length < 4 || i % 4 > 1)); out.push(...[0, 1].flatMap(l => [h('h3', {}, LANES[l]), things(c, by(l), c.cuts.some(q => q.k === k) ? 'Nothing. The belt behind does not run into it.' : 'Nothing.')])); }
  if (c.boxes.has(k) && c.has[c.boxes.get(k)]) out.push(h('h3', {}, 'Holds'), things(c, [c.boxes.get(k)], 'Nothing goes in or out.'));
  const M = c.machines.get(k), lack = M ? c.needs.filter(q => q.m === k) : []; if (M && (M.wants.length || M.fuel || M.furnace || M.lab) && !M.any) { out.push(h('h3', {}, 'Gets'), things(c, [M.in], 'Nothing yet.')); for (const q of lack) { const s = q.from.map(f => c.sources[f.s]), what = q.item === 'fuel' ? 'fuel' : want(q.item); out.push(h('p', { class: 'why' }, s.length ? `Needs ${what}, which may come from outside: ${where(s[0])}.` : `Nothing here brings it ${what}.`)); } }
  return [...out, ...own.flatMap(sayPart), ...fluids(k)].flat(Infinity).filter(Boolean);
}
/* The sidebar's list of what has to come in. `before` puts the sidebar away in a narrow window. */
export function outsideSection(before) {
  const all = [...carried().sources, ...plumbed().sources].filter(sayable), l = all.filter(s => s.wants.size || s.said.some(Boolean)), rest = all.length - l.length, sure = l.filter(open); if (!l.length && !rest) return null;
  const one = s => { const said = [...new Set(s.said.flatMap(v => v || []))], guess = !said.length && s.guess ? [...new Set(s.guess.flat())] : [], show = said.length ? said : guess, text = show.length ? show.map(name).join(', ') : s.said.some(Boolean) ? 'Nothing' : [...s.wants].map(want).join(' or ') || 'Not known', cap = text[0].toUpperCase() + text.slice(1);
    return h('li', {}, h('button', { type: 'button', class: 'line', 'aria-label': `${cap}${guess.length ? ', a guess' : ''}, ${where(s)}, show`, onclick: () => { before(); go(s.kind === 'pipes' ? [first(s)] : s.list.map(at)); } }, h('span', { class: 'pic' }, show.length ? icon(show[0], name(show[0])) : h('span', { class: 'icon ask', 'aria-hidden': 'true' }, '?')), h('span', {}, cap, h('small', {}, where(s))), guess.length > 0 && h('em', {}, 'Guess'))); };
  return h('section', {}, h('h3', {}, h('div', { class: 'sum' }, h('span', {}, 'Needs from outside'), h('b', {}, n(l.length || rest)))), l.length > 0 && h('ul', {}, l.slice(0, MOST).map(one)), l.length > MOST && h('p', { class: 'why' }, `And ${n(l.length - MOST)} more.`), sure.length > 0 && h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => { change(d => { for (const s of sure) tell(d, s.key, guessed(s)); }); seal(); } }, sure.length > 1 ? `Use all ${n(sure.length)} guesses` : 'Use the guess')),
    rest > 0 && h('p', { class: 'why' }, `${l.length ? `${n(rest)} more way${rest > 1 ? 's' : ''} in` : rest > 1 ? 'Ways in' : 'One way in'} that no machine here depends on. Select ${rest > 1 ? 'one' : 'it'} to say what comes in.`));
}
