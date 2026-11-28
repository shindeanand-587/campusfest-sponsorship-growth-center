import { RAW } from './load.mjs';
import * as E from '../src/engine.js';
import { ask } from '../src/copilot.js';
const db = E.hydrate(RAW); const st = E.defaultState(db);
const qs = process.argv.slice(2);
let ctx = {};
for (const q of qs) {
  const a = ask(q, { db, st }, ctx); ctx = { last: a.ctx };
  console.log('\nQ:', q, `\n[${a.scope}] plan: ${a.plan}`);
  a.lines.forEach((l) => console.log('  ' + l));
  if (a.table) { console.log('  | ' + a.table.cols.join(' | ')); a.table.rows.slice(0, 9).forEach((r) => console.log('  | ' + r.join(' | '))); if (a.table.rows.length > 9) console.log('  | …' + (a.table.rows.length - 9) + ' more'); }
  if (a.actions.length) console.log('  ACTIONS:', a.actions.map((x) => `[${x.type}] ${x.label}`).join(' ; '));
  if (a.assumptions.length) console.log('  ASSUME:', a.assumptions.join(' ; '));
}
