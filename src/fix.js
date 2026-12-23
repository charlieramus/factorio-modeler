/* Mistakes with one certain answer. No page code. check() says which building looks turned round, as `turn`; here that is tried, and it only counts when it helps. */
import { check } from './check.js';
import { see } from './builddoc.js';
import { idle, planMove } from './buildedit.js';
import { apply } from './buildgroup.js';

/* Whether a problem has an answer to offer. */
export const fixes = p => !!p.turn;
/* The plan that turns it round, or null when that would leave as many errors as before or make others. */
export function planFix(L, DATA, doc, p, mode = 'sa') {
  const plan = planMove(L, doc, [p.turn.i], it => p.turn.b.t === 'underground-belt' ? { ...it, out: !it.out } : { ...it, d: (it.d + 8) % 16 }); if (idle(plan) || plan.blocked.length) return null;
  const after = { ...doc }; apply(L, DATA, after, plan); const bad = d => check(L, DATA, see(L, d), d, mode).filter(q => q.level === 'error').length; return bad(after) < bad(doc) ? plan : null;
}
