import { D, P, nm, save, ui } from '../state.js';
import { $, esc, fmt, opt, power, rate, up } from '../format.js';
import { solve } from '../solver.js';
import { graph } from './graph.js';

const item = (i, v, act) => act ? `<button class="it" data-input="${esc(i)}" title="Supply ${esc(nm(i))} from elsewhere instead of making it here"><b>${rate(v)}</b> ${esc(nm(i))}</button>` : `<span class="it"><b>${rate(v)}</b> ${esc(nm(i))}</span>`;

export function render() {
  save(); const d = D(), p = P(), per = ui.unit === 60 ? '/min' : '/s'; let html = '', R;
  try { R = solve(d, p); } catch (e) { R = { rows: [], error: 'The solver failed on this plan: ' + e.message, items: {}, imports: {}, surplus: {} }; }
  $('#chips').innerHTML = Object.keys(p.inputs).map(i => `<button data-uninput="${esc(i)}">Supplied: ${esc(nm(i))} ✕</button>`).join('') + Object.keys(p.avoid).map(i => `<button data-unavoid="${esc(i)}">Avoiding: ${esc((d.recipes.find(r => r.id === i) || { n: i }).n)} ✕</button>`).join('');
  $('#msg').textContent = R.error || (R.wide ? 'This can only work by importing something it would normally make. Check the import list.' : '');
  const has = p.targets.length > 0; $('#view').hidden = !has || !R.rows.length;
  if (!has) { $('#sum').innerHTML = ''; $('#graph').hidden = true; $('#table').hidden = false; $('#table').innerHTML = `<div class="empty">Add something to make and you'll get the machines, raw materials and power it needs.<br><br>${['automation-science-pack', 'electronic-circuit', 'rocket-fuel', 'low-density-structure', 'processing-unit'].map(i => `<button data-ex="${i}">${esc(nm(i))}</button>`).join('')}</div>`; return; }
  const list = o => { const k = Object.keys(o).sort((a, b) => o[b] - o[a]); return k.length ? '<ul>' + k.map(i => `<li><span>${esc(nm(i))}</span><span>${rate(o[i])}${per}</span></li>`).join('') + '</ul>' : '<span class="sub">None</span>'; };
  const raw = {}; R.rows.filter(r => r.kind === 'mine' || r.kind === 'gather').forEach(r => r.outs.forEach(([i, a]) => raw[i] = (raw[i] || 0) + a));
  $('#sum').innerHTML = `<div><h3>Power, without beacons</h3><div class="big">${power(R.power || 0)}</div>${R.fuel ? `<span class="sub">plus ${fmt(R.fuel)} MW of burner fuel</span>` : ''}</div><div><h3>Raw materials</h3>${list(raw)}</div><div><h3>${ui.mode === 'sa' ? 'Bring in from elsewhere' : 'Supplied'}</h3>${list(R.imports)}</div>${Object.keys(R.surplus).length ? `<div><h3>Leftover, needs an outlet</h3>${list(R.surplus)}</div>` : ''}`;
  $('#table').hidden = ui.view !== 'table'; $('#graph').hidden = ui.view !== 'graph';
  if (ui.view === 'graph') return graph(R);
  const belts = d.belts, belt = outs => outs.filter(([i]) => !d.items[i].f).map(([i, a]) => { const b = belts[belts.length - 1], f = belts.find(x => x[1] >= a) || b; return `<div>${fmt(a / f[1])} × ${esc(f[0].replace(/ ?transport belt/i, '') || 'Yellow')}</div>`; }).join('');
  html = '<table><thead><tr><th class="num">Machines</th><th>Machine</th><th>Recipe</th><th>Uses ' + per + '</th><th>Makes ' + per + '</th><th>Belts out</th><th class="num">Power</th><th></th></tr></thead><tbody>';
  for (const r of R.rows) { const c = r.cfg, M = c.mid && d.machines[c.mid];
    const ms = !M ? `<span class="sub">${{ spoil: 'Left to spoil', gather: 'Collected', launch: 'Rocket launch' }[r.kind] || ''}</span>` : `<select data-mach="${esc(r.id)}" aria-label="Machine for ${esc(r.name)}">${c.all.map(i => opt(i, d.machines[i].n, c.mid)).join('')}</select>` + (M.m && r.kind !== 'farm' ? `<select data-rmod="${esc(r.id)}" aria-label="Modules for ${esc(r.name)}">${opt('', 'No modules', c.mods)}${Object.keys(d.modules).filter(i => d.modules[i].cat !== 'productivity' ? !M.ae || M.ae.includes(d.modules[i].cat === 'efficiency' ? 'consumption' : d.modules[i].cat) : d.recipes.find(x => x.id === r.id).p && (!M.ae || M.ae.includes('productivity'))).map(i => opt(i, M.m + ' × ' + d.modules[i].n, c.mods)).join('')}</select>` : '');
    html += `<tr><td class="num">${r.machines ? `<span class="cnt">${up(r.machines)}</span><div class="sub">${fmt(r.machines)}</div>` : ''}</td><td>${ms}</td><td>${esc(r.name)}${c.prod ? `<div class="sub">+${fmt(c.prod * 100)}% productivity</div>` : ''}</td><td class="ins">${r.ins.map(([i, a]) => item(i, a, true)).join('')}</td><td class="outs">${r.outs.map(([i, a]) => item(i, a)).join('')}</td><td class="sub">${belt(r.outs)}</td><td class="num">${r.kw ? power(r.kw) : r.fuelMW ? fmt(r.fuelMW) + ' MW fuel' : ''}</td><td><button class="quiet" data-avoid="${esc(r.id)}" title="Find another way without this recipe">Avoid</button></td></tr>`; }
  $('#table').innerHTML = html + '</tbody></table>';
}
