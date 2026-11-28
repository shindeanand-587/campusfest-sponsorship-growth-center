import assert from 'assert';
import { RAW, GT } from './load.mjs';
import * as E from '../src/engine.js';
const db = E.hydrate(RAW); let st = E.defaultState(db);
let pass = 0; const ok = (c, msg) => { assert.ok(c, msg); pass++; }; const eq = (a, b, msg) => { assert.deepStrictEqual(a, b, msg + ` (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`); pass++; };
// 1. snapshots match pandas ground truth on every checked date (no leakage, dedupe)
for (const [d, g] of Object.entries(GT)) {
  const s = E.snapshot(db, st, d), m = E.metrics(db, st, s);
  for (const stg of E.ALL_STAGES) eq(m.byStage[stg].n, g.stages[stg] || 0, `${d} stage ${stg}`);
  eq(m.signedValue, g.confirmed_value, `${d} confirmed value`);
  for (const q of E.QUAL_STATUSES) eq(m.qualCounts[q], g.qual[q] || 0, `${d} qual ${q}`);
  eq(m.interactionCount, g.interactions, `${d} interactions`);
  eq(s.inter.filter((i) => i.event_type === 'outreach_sent').length, g.sends, `${d} sends`);
}
const s = E.snapshot(db, st), m = E.metrics(db, st, s);
eq(db.interactions.length, 950, 'dedup interactions'); eq(db.history.length, 228, 'dedup history'); eq(db.qualification.length, 433, 'dedup qual');
eq(m.signedCount, 24, 'signed'); eq(m.signedValue, 2240000, 'signed value'); eq(m.cashTypeValue, 2000000, 'cash type'); eq(m.inKindValue, 240000, 'in kind'); eq(m.inKindCount, 4, 'in kind n');
eq(m.byStage.negotiating.value, 720000, 'negotiating value'); eq(m.qualifiedCount, 60, 'qualified'); eq(m.target.confirmed_partnerships_goal, 28, 'goal');
eq(Math.round(m.expectedCash), 1900000, 'expected cash');
const C = Object.fromEntries(m.byCampaign.map((c) => [c.id, c]));
eq([C.SC05.signed, C.SC05.signedValue, C.SC02.signed, C.SC02.signedValue, C.SC04.signed, C.SC04.signedValue], [9, 785000, 8, 785000, 7, 670000], 'warm campaigns');
eq([C.SC01.signed, C.SC03.signed, C.SC06.signed], [0, 0, 0], 'cold wins');
eq([C.SC01.rootTouches, C.SC03.rootTouches, C.SC06.rootTouches, C.SC02.rootTouches, C.SC05.rootTouches, C.SC04.rootTouches], [224, 54, 44, 9, 21, 18], 'touches');
eq(m.rootTouches, 370, 'root touches'); eq(Math.round(m.coldTouchShare * 1000), 870, 'cold touch share');
eq([C.SC05.qualifiedNoOpp, C.SC04.qualifiedNoOpp, C.SC02.qualifiedNoOpp, C.SC01.qualifiedNoOpp, C.SC03.qualifiedNoOpp, C.SC06.qualifiedNoOpp], [6, 6, 0, 1, 3, 2], 'qualified no opp');
eq(m.byCampaign.reduce((a, c) => a + c.oppOnUnqualified, 0), 15, 'opps on unqualified brands');
eq([C.SC01.verdict, C.SC03.verdict, C.SC06.verdict, C.SC02.verdict, C.SC05.verdict, C.SC04.verdict], ['Stop', 'Change', 'Change', 'Scale', 'Scale + fix leak', 'Scale + fix leak'], 'verdicts');
eq(Math.round(C.SC02.winRate * 100), 89, 'warm intro win rate'); eq(m.byGroup.warm.winRate, 24 / 25, 'warm win'); eq(m.byGroup.cold.winRate, 0, 'cold win');
eq(m.stalledCount, 26, 'all open deals stalled at dataset end'); eq(m.alerts.find((a) => a.id === 'stalled-negotiating').oppIds.length, 8, 'stalled neg');
const f = m.funnel(); eq(f.map((x) => x.n), [180, 180, 109, 60, 60, 58, 46, 39, 24], 'funnel'); eq(f.map((x) => x.warm + x.cold), f.map((x) => x.n), 'funnel split is additive'); eq([f[8].warm, f[8].cold, f[4].warm, f[4].cold], [24, 0, 36, 24], 'funnel warm/cold');
eq(Math.round(m.velocity.medianCycle * 10) / 10, 10.1, 'median cycle');
const t = Object.fromEntries(m.timing.map((x) => [x.from + '>' + x.to, x]));
eq([t['negotiating>partner_confirmed'].max, t['negotiating>lost'].min, t['proposal_sent>negotiating'].max, t['contacted>proposal_sent'].max, t['prospecting>contacted'].max], [2, 6, 5, 4, 3], 'stage timing');
// 2. scenario = slide 1 arithmetic
const base = E.scenario(m, st, E.PRESETS.base), str = E.scenario(m, st, E.PRESETS.stretch);
console.log('BASE', base.partners.toFixed(1), Math.round(base.signed), Math.round(base.cash), '| STRETCH', str.partners.toFixed(1), Math.round(str.signed), Math.round(str.cash));
ok(Math.abs(base.cash - 2650000) < 15000, 'base cash ≈ 26.5L'); ok(Math.abs(str.cash - 3500000) < 15000, 'stretch cash ≈ 35L');
// 3. changed data flows through: confirm a stalled deal, lose another, change value
let st2 = E.updateOpp(db, st, s, 'O028', { stage: 'partner_confirmed' });
let s2 = E.snapshot(db, st2), m2 = E.metrics(db, st2, s2);
eq([m2.signedCount, m2.signedValue, m2.byStage.negotiating.n], [25, 2350000, 7], 'after confirming O028');
st2 = E.updateOpp(db, st2, s2, 'O043', { stage: 'lost' }); st2 = E.updateOpp(db, st2, E.snapshot(db, st2), 'O001', { proposed: 250000 });
s2 = E.snapshot(db, st2); m2 = E.metrics(db, st2, s2);
eq([m2.signedValue, m2.byStage.negotiating.n, m2.byStage.lost.n], [2400000, 6, 8], 'after more edits');
eq(E.metrics(db, st, E.snapshot(db, st)).signedValue, 2240000, 'original untouched');
// edits made at an earlier as-of date do not leak before it
let st3 = { ...st, asOf: '2025-03-15' }; st3 = E.updateOpp(db, st3, E.snapshot(db, st3), 'O053', { stage: 'lost' });
eq(E.metrics(db, st3, E.snapshot(db, st3, '2025-03-14')).byStage.negotiating.n, E.metrics(db, st, E.snapshot(db, st, '2025-03-14')).byStage.negotiating.n, 'no leak before edit');
eq(E.metrics(db, st3, E.snapshot(db, st3, '2025-04-20')).byStage.negotiating.n, 7, 'edit applies later');
// new opp + task linkage
let st4 = E.addOpp(db, st, { brand_id: 'A157', campaign_id: 'SC04', proposed: 95000, owner_id: 'T05' });
let m4 = E.metrics(db, st4, E.snapshot(db, st4)); eq([m4.oppCount, m4.byCampaign.find((c) => c.id === 'SC04').qualifiedNoOpp], [59, 5], 'new opp closes leak');
const a = m.alerts.find((x) => x.id === 'warm-qualified-no-opp'); eq(a.brandIds.length, 12, 'leak alert');
let st5 = E.addTask(db, st, { ...a.task, source: 'copilot' }); let m5 = E.metrics(db, st5, E.snapshot(db, st5));
ok(m5.alerts.find((x) => x.id === 'warm-qualified-no-opp').covered, 'task covers alert'); ok(m5.atRiskCovered > 0, 'covered value');
const tl = E.timeline(db, st); eq([tl.length, tl[tl.length - 1].value, tl[tl.length - 1].count], [96, 2240000, 24], 'timeline');
console.log('alerts:', m.alerts.map((x) => `${x.severity}:${x.title}`).join(' | '));
console.log('engine tests passed:', pass);
