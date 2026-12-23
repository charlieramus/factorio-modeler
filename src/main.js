import './style.css';
import './icons.js';
import { D, P, nm, ui } from './state.js';
import { $ } from './format.js';
import { lockedFor } from './solver.js';
import { controls } from './ui/controls.js';
import { render } from './ui/results.js';

const addTarget = i => { if (!P().targets.some(t => t.id === i)) P().targets.push({ id: i, rate: 1 }); controls(); render(); };
const tryAdd = () => { const v = $('#add').value.trim().toLowerCase(); if (!v) return; const ids = Object.keys(D().items).filter(i => !D().items[i].h && i !== 'fluid-unknown'); const hit = ids.find(i => nm(i).toLowerCase() === v); if (hit) { $('#add').value = ''; addTarget(hit); } };
$('#add').addEventListener('input', e => { if (!e.inputType || e.inputType === 'insertReplacementText') tryAdd(); }); $('#add').addEventListener('change', tryAdd);
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const s = b.dataset, p = P(); const seg = b.closest('.seg');
  if (seg) { ui[seg.id] = seg.id === 'unit' ? +s.v : s.v; } else if (s.del !== undefined) p.targets.splice(+s.del, 1); else if (s.input) p.inputs[s.input] = 1; else if (s.uninput) delete p.inputs[s.uninput]; else if (s.avoid) p.avoid[s.avoid] = 1; else if (s.unavoid) delete p.avoid[s.unavoid]; else if (s.ex) return addTarget(s.ex);
  else if (b.id === 'reset') { p.targets = []; p.inputs = {}; p.avoid = {}; p.machine = {}; p.rowModule = {}; } else return; controls(); render(); });
document.addEventListener('change', e => { const t = e.target, s = t.dataset, p = P(); if (t.id === 'add') return; const v = Math.max(0, +t.value || 0);
  if (s.k !== undefined) p.targets[+s.k].rate = v / ui.unit; else if (s.m) { if (t.checked) delete p.off[s.m]; else p.off[s.m] = 1; } else if (s.r) p.research[s.r] = v; else if (s.mach) p.machine[s.mach] = t.value; else if (s.rmod) p.rowModule[s.rmod] = t.value;
  else if (t.id === 'planet') { p.planet = t.value; p.recycle = t.value === 'fulgora'; { const all = lockedFor(''), now = lockedFor(t.value); for (const m in all) if (now[m]) p.off[m] = 1; else delete p.off[m]; } controls(); } else if (t.id === 'recycle') p.recycle = t.checked; else if (['module', 'fallback', 'beacon', 'fuel'].includes(t.id)) p[t.id] = t.value; else if (t.id === 'yield') p.yield = v || 100; else if (t.id in p) p[t.id] = v; render(); });

controls(); render();
