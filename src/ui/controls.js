import { D, P, nm, ui } from '../state.js';
import { $, esc, opt } from '../format.js';

export function controls() {
  const d = D(), p = P(); document.querySelectorAll('.seg').forEach(s => s.querySelectorAll('button').forEach(b => { const on = b.dataset.v === String(ui[s.id]); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }));
  $('#ver').textContent = 'Recipe data: Factorio ' + d.version;
  $('#itemlist').innerHTML = Object.keys(d.items).filter(i => !d.items[i].h && i !== 'fluid-unknown').sort((a, b) => nm(a).localeCompare(nm(b))).map(i => `<option value="${esc(nm(i))}">`).join('');
  $('#targets').innerHTML = p.targets.map((t, k) => `<div class="tg"><span>${esc(nm(t.id))}</span><input type="number" min="0" step="any" data-k="${k}" value="${+(t.rate * ui.unit).toPrecision(8)}" aria-label="${esc(nm(t.id))} rate"><button data-del="${k}" class="quiet" aria-label="Remove ${esc(nm(t.id))}">✕</button></div>`).join('');
  $('#planetbox').hidden = $('#qualbox').hidden = ui.mode === 'base';
  $('#planet').innerHTML = Object.keys(d.planets).map(i => opt(i, d.planets[i].n, p.planet)).join(''); $('#recycle').checked = p.recycle;
  const groups = {}; for (const id in d.machines) { const m = d.machines[id]; if (['offshore-pump', 'boiler', 'nuclear-reactor', 'agricultural-tower', 'rocket-silo', 'pumpjack', 'captive-biter-spawner', 'crusher', 'recycler', 'oil-refinery', 'centrifuge'].includes(id)) continue; groups[id] = m; }
  $('#machines').innerHTML = Object.keys(groups).sort((a, b) => groups[a].c[0].localeCompare(groups[b].c[0]) || groups[a].s - groups[b].s).map(i => `<label class="chk"><input type="checkbox" data-m="${i}"${p.off[i] ? '' : ' checked'}>${esc(groups[i].n)}</label>`).join('');
  $('#fuel').innerHTML = d.fuels.filter(f => f[2].includes('chemical')).map(f => opt(f[0], nm(f[0]), p.fuel)).join('');
  const mods = f => opt('', 'Nothing', '') + Object.keys(d.modules).filter(f).sort((a, b) => d.modules[a].cat.localeCompare(d.modules[b].cat) || a.localeCompare(b)).map(i => opt(i, d.modules[i].n, '')).join('');
  for (const [id, f] of [['module', () => true], ['fallback', i => d.modules[i].cat !== 'productivity'], ['beacon', i => ['speed', 'efficiency'].includes(d.modules[i].cat)]]) { $('#' + id).innerHTML = mods(f); $('#' + id).value = p[id]; }
  for (const id of ['machineQ', 'moduleQ', 'beaconQ', 'beaconModQ']) $('#' + id).innerHTML = d.quality.map(q => opt(q[1], q[0], p[id])).join('');
  for (const id of ['beaconN', 'mining', 'yield']) $('#' + id).value = p[id];
  $('#research').innerHTML = Object.keys(d.research).map(t => `<label class="f">${esc(t.replace(/-productivity$/, '').replace(/-/g, ' ').replace(/^./, c => c.toUpperCase()))} level<input type="number" min="0" data-r="${t}" value="${p.research[t] || 0}"></label>`).join('');
}
