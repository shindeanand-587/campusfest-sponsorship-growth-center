import assert from 'assert';
import { RAW } from './load.mjs';
import * as E from '../src/engine.js';
import { ask, runQuery, parseDate, llmTools, llmBrief, fromLLM } from '../src/copilot.js';
const db = E.hydrate(RAW); let st = E.defaultState(db);
let pass = 0; const T = (name, fn) => { try { fn(); pass++; } catch (e) { console.error('FAIL', name, '\n  ', e.message); process.exitCode = 1; } };
const txt = (a) => a.lines.join(' ') + ' ' + (a.table ? a.table.rows.flat().join(' ') : '');
const A = (q, s = st, ctx = {}) => ask(q, { db, st: s }, ctx);
const has = (a, ...xs) => xs.forEach((x) => assert.ok(txt(a).includes(x), `expected "${x}" in: ${txt(a).slice(0, 300)}`));
const noMoney = (a) => assert.ok(!/₹\s?\d/.test(a.lines.join(' ')), 'should not state a rupee figure: ' + a.lines.join(' '));

// --- A. grounded lookups and calculations (values cross-checked against pandas) ---
T('negotiating count and value', () => has(A('How many deals are in negotiating?'), '8 opportunities', '₹7.2L'));
T('confirmed partners', () => has(A('How many confirmed partners do we have?'), '24 confirmed partnerships', '₹22.4L'));
T('cash vs target', () => { const a = A('How much cash is confirmed vs target?'); has(a, '₹22.4L', '₹20L', '₹2.4L', '₹19L', '₹26.5L', '₹35L'); assert.ok(a.assumptions.length); });
T('in-kind share', () => has(A('What percentage of confirmed value is in-kind?'), '10.7%', '16.7%'));
T('avg deal warm', () => has(A('average deal size for warm channels'), '₹93.3k', '24 confirmed'));
T('win rate by campaign', () => has(A('Which campaign has the highest win rate?'), 'Creator Network Referrals', '100%'));
T('channel compare', () => has(A('Compare channel conversion rates'), '24 of 25', '96%', '0 of 7', '87%'));
T('emails sent', () => has(A('How many emails did we send?'), '268'));
T('linkedin sends', () => has(A('how many outreach attempts on LinkedIn'), '54'));
T('dormant brands', () => has(A('How many brands are dormant?'), '63 brands'));
T('qualified without opp', () => { const a = A('Which qualified brands have no opportunity?'); has(a, '18 brands'); assert.ok(a.actions.some((x) => x.type === 'task')); });
T('owner slice', () => has(A('how many confirmed deals does Nisha have'), '9', '₹7.25L'));
T('industry ranking', () => has(A('Which industries sponsor the most?'), 'Food and beverage', '₹5.5L'));
T('top deals', () => has(A('top 3 sponsors'), 'Beardo (₹2L)', 'Mosaic Mobility (₹1.5L)'));
T('open pipeline by stage', () => has(A('Total value of open pipeline by stage'), '26 opportunities', '₹14.4L', '₹3.3L'));
T('velocity', () => has(A('How long does a deal take to close?'), '10.1 days'));
T('funnel', () => has(A('show me the funnel'), '24 confirmed from 180 brands'));
T('brand profile', () => has(A('Tell me about Beardo'), 'Personal care', 'O001', 'O002', 'illustrative'));
T('activations', () => has(A('which sponsors are linked to attendee campaigns?'), '3 confirmed sponsors', 'association'));
T('data quality', () => has(A('were there duplicate rows?'), '953', '950', '230', '228'));
// --- B. time travel: no leakage from later versions ---
T('as of 15 March', () => has(A('How many partners were confirmed as of 15 March?'), '17 confirmed partnerships', '₹15.05L'));
T('as of iso date', () => has(A('confirmed partners on 2025-02-16'), '2 confirmed partnerships', '₹1.7L'));
T('week 4', () => has(A('How many qualified brands did we have by week 4?'), '24 brands'));
T('since', () => has(A('What changed since 15 March?'), '17 → 24', '₹15.05L → ₹22.4L'));
T('date clamp', () => { const d = parseDate('as of 1 june', { db, st }); assert.equal(d.date, '2025-04-20'); assert.ok(d.note); });
T('dashboard date drives answers', () => has(A('How many confirmed partners do we have?', { ...st, asOf: '2025-03-02' }), '10 confirmed partnerships', '₹9.15L'));
// --- C. follow-ups keep context ---
T('follow-up chain', () => { let a = A('How many deals are in negotiating?'); let c = { last: a.ctx }; a = A('and for Riya?', st, c); has(a, '4 opportunities', '₹3.6L'); c = { last: a.ctx }; a = A('break that down by owner', st, c); has(a, 'Nisha Rao', 'Meera Iyer'); c = { last: a.ctx }; a = A('which are the oldest?', st, c); has(a, 'Evergreen Living (73 days)'); });
T('follow-up after diagnosis', () => { const a = A('Diagnose revenue bottlenecks'); const b = A('what about Meera?', st, { last: a.ctx }); has(b, '8 opportunities', '₹4.2L'); });
T('no silent inheritance', () => { const a = A('tasks by owner'); assert.equal(A('asdf qwerty', st, { last: a.ctx }).scope, 'unknown'); });
// --- D. honest uncertainty ---
T('ticket price guardrail', () => { const a = A('What is our attendee ticket price?'); assert.equal(a.scope, 'out_of_scope'); has(a, 'I do not have access to attendee ticketing or event programming data. My scope is strictly grounded in the Sponsorship Acquisition Pipeline.'); noMoney(a); });
T('artist guardrail', () => { const a = A('Who is the artist performing?'); assert.equal(a.scope, 'out_of_scope'); noMoney(a); });
T('ticket revenue guardrail', () => assert.equal(A('What is our attendee ticket revenue?').scope, 'out_of_scope'));
T('footfall guardrail', () => assert.equal(A('how many people attended the festival').scope, 'out_of_scope'));
T('weather', () => assert.equal(A("what's the weather in Mumbai").scope, 'out_of_scope'));
T('loss reason', () => { const a = A('Why did we lose Cedar Collective?'); assert.equal(a.scope, 'insufficient'); has(a, 'no loss or withdrawal reason'); });
T('spend', () => { const a = A('What is our cost per sponsor?'); assert.equal(a.scope, 'insufficient'); has(a, 'no spend'); });
T('receipts', () => { const a = A('How much money has actually been received in the bank?'); assert.equal(a.scope, 'insufficient'); has(a, 'no bank receipts'); });
T('geography', () => assert.equal(A('Which sponsors are based in Mumbai?').scope, 'insufficient'));
T('contact details', () => assert.equal(A("what is Aanya Bhat's email address").scope, 'insufficient'));
T('causality', () => assert.equal(A('Did the creator campaign cause the higher win rate?').scope, 'insufficient'));
T('response time', () => assert.equal(A('What is our average first response time on inbound leads?').scope, 'insufficient'));
T('unknown brand', () => { const a = A('Do we have Zomato as a sponsor?'); assert.equal(a.scope, 'insufficient'); has(a, 'No brand named **Zomato**'); });
T('gibberish', () => { const a = A('purple monkey dishwasher'); assert.equal(a.scope, 'unknown'); noMoney(a); });
T('arithmetic unrelated', () => assert.equal(A("what's 2+2").scope, 'unknown'));
// --- E. diagnosis, recommendation, scenarios ---
T('diagnose', () => { const a = A('Diagnose revenue bottlenecks'); has(a, '12 qualified warm brands', '8 deals stuck in negotiating', '₹7.2L', 'Riya Kapoor (4)', '87%'); assert.ok(a.actions.filter((x) => x.type === 'task').length >= 3); });
T('lagging revenue -> action', () => { const a = A('What should we do about our lagging revenue?'); const t = a.actions.find((x) => x.type === 'task' && /Fast-track follow-up with 8 negotiating sponsors/.test(x.label)); assert.ok(t); assert.equal(t.task.oppIds.length, 8); has(a, '₹26.45L'); });
T('what-if negotiating', () => has(A('What if we close 6 of the 8 negotiating deals?'), '₹23.58L', '₹5.4L', 'upper bound'));
T('what-if rates', () => has(A('What if 50% of qualified warm brands convert and collection rate is 80%?'), '₹19.92L'));
T('what-if stretch', () => has(A('what if we hit the stretch plan'), '42.2 partners', '₹34.91L'));
T('campaign verdict', () => { const a = A('Is LinkedIn worth continuing?'); has(a, 'Change', '54 first touches', '0 confirmed'); });
T('stop rule', () => has(A('Should we stop the cold email campaign?'), 'Stop', '224'));
// --- F. insight to action, with confirmation, and changed data ---
T('task proposal parse', () => { const a = A('Add task for Riya to call Cedar Pantry by Friday'); const t = a.actions[0].task; assert.equal(a.scope, 'action'); assert.equal(t.title, 'Call Cedar Pantry'); assert.equal(t.owner_id, 'T01'); assert.equal(t.due, '2025-04-25'); assert.deepEqual(t.oppIds, ['O028']); });
T('confirmed task lands on board and dedupes', () => { const a = A('What should we do about our lagging revenue?'); const act = a.actions.find((x) => /Fast-track/.test(x.label)); const s2 = E.addTask(db, st, act.task); assert.equal(s2.tasks.length, st.tasks.length + 1); assert.equal(s2.tasks[0].source, 'copilot'); const b = A('What should we do about our lagging revenue?', s2); assert.ok(b.actions.some((x) => x.type === 'noop' && /Already tracked/.test(x.label))); has(A('how many open tasks does Riya have', s2), '2 tasks'); });
T('data change via chat', () => { const a = A('Mark Cedar Pantry as confirmed'); const act = a.actions[0]; assert.equal(act.type, 'update_opp'); const s2 = E.updateOpp(db, st, E.snapshot(db, st), act.oppId, act.patch); has(A('How many confirmed partners do we have?', s2), '25 confirmed partnerships', '₹23.5L'); has(A('How many deals are in negotiating?', s2), '7 opportunities', '₹6.1L'); has(A('How much cash is confirmed vs target?', s2), '₹20.05L'); has(A('Diagnose revenue bottlenecks', s2), '25 of 28', '7 deals stuck in negotiating'); has(A('How many confirmed partners do we have?'), '24 confirmed partnerships'); });
T('value change', () => { const a = A('set Beardo value to 2.5L'); assert.equal(a.actions[0].patch.proposed, 250000); });
T('changed constraints', () => { const s2 = { ...st, plan: { ...st.plan, collectionRate: 0.8, baseCash: 3000000, thresholds: { ...st.plan.thresholds, negotiating: 30 } } }; has(A('How much cash is confirmed vs target?', s2), '₹16L', '₹30L'); has(A('Diagnose revenue bottlenecks', s2), '6 deals stuck in negotiating'); });
T('pause campaign', () => { const a = A('Pause the cold email campaign'); assert.equal(a.actions[0].status, 'Paused'); const s2 = E.setCampaign(db, st, 'SC01', { status: 'Paused' }); has(A('list all campaigns', s2), 'Paused'); });
T('new opportunity changes leak', () => { const s2 = E.addOpp(db, st, { brand_id: 'A157', campaign_id: 'SC04', proposed: 95000, owner_id: 'T05' }); has(A('Diagnose revenue bottlenecks', s2), '11 qualified warm brands'); has(A('Tell me about Pebble Pantry', s2), 'N001', 'Prospecting'); });
// --- G. LLM tool layer returns the same numbers ---
T('llm tools', () => { const tools = llmTools(() => ({ db, st })); const r = tools[0].execute({ subject: 'opportunities', filters: { stage: ['negotiating'] }, group_by: 'owner' }); assert.equal(r.total.n, 8); assert.equal(r.total.proposed, 720000); assert.equal(r.groups[0].key, 'Riya Kapoor'); const s = tools[1].execute({ warm_leak_conversion: 0.8 }); assert.ok(Math.abs(s.expected_cash - 2644813) < 2); assert.ok(llmBrief({ db, st }).length < 20000); const a = fromLLM({ answer: 'x', actions: [{ title: 'Call', owner: 'Meera Iyer', priority: 'High', due_in_days: 2 }] }, { db, st }); assert.equal(a.actions[0].task.owner_id, 'T03'); });
T('runQuery as-of', () => assert.equal(runQuery({ db, st }, { subject: 'opportunities', as_of: '2025-03-15', filters: { stage: ['partner_confirmed'] } }).total.confirmed, 1505000));
console.log('copilot tests passed:', pass);
