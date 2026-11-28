// Grounded copilot. A question is parsed into a structured query, the query is
// executed by the same engine the dashboard uses, and the answer is rendered
// from the result. No number is typed into this file as an answer.
import * as E from './engine.js';
const { inr, pct, fmtDate, STAGE_LABEL } = E;

const CAMPAIGN_ALIASES = {
  SC01: ['brand discovery email', 'discovery email', 'brand discovery', 'cold email', 'email blast', 'cold mail'],
  SC02: ['warm partner introductions', 'warm partner introduction', 'warm partner intro', 'warm introductions', 'warm intros', 'warm intro', 'partner introductions', 'alumni intros', 'alumni'],
  SC03: ['brand leader linkedin', 'linkedin', 'inmail'],
  SC04: ['partner interest form', 'interest form', 'partner form', 'web inbound', 'inbound form', 'inbound'],
  SC05: ['creator network referrals', 'creator network', 'creator referrals', 'creator referral', 'creators', 'creator'],
  SC06: ['past conversation revival', 'past conversation', 'revival'],
};
const STAGE_WORDS = [
  ['partner_confirmed', /\b(confirmed|signed|closed[- ]won|won|partner_confirmed)\b/],
  ['negotiating', /\b(negotiat\w*)\b/],
  ['proposal_sent', /\b(proposals?( sent)?|proposal_sent)\b/],
  ['contacted', /\b(contacted)\b/],
  ['prospecting', /\b(prospecting|prospects?)\b/],
  ['lost', /\b(lost|closed[- ]lost)\b/],
  ['withdrawn', /\b(withdrawn|withdrew|pulled out)\b/],
];
const INDUSTRY_WORDS = [
  ['Consumer products', /\b(consumer products?|consumer|fmcg|d2c)\b/], ['Education', /\b(education|edtech|ed-tech)\b/],
  ['Food and beverage', /\b(food and beverage|food & beverage|f&b|food|beverages?)\b/], ['Media', /\bmedia\b/], ['Mobility', /\bmobility\b/], ['Personal care', /\bpersonal care\b/],
];
const OUT_OF_SCOPE = [
  [/\b(tickets?|ticketing|attendees?|attendance|footfall|registrations?|rsvps?|turnout|visitors?|crowd|audience size|how many people)\b/, 'attendee'],
  [/\b(artists?|performers?|performing|performance|line-?up|headliners?|band|dj|celebrit\w+|concert|singer|comedian|pro-?nite|competitions?|workshops?|event schedule)\b/, 'programming'],
  [/\b(weather|rain|temperature|venue|parking|hotel|flights?|security|volunteers?|merch\w*|stock price|bitcoin|crypto|cricket|football|movie|recipe|joke|poem|president|prime minister|capital of|translate|python|javascript|horoscope)\b/, 'other'],
];
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const sum = (xs, f = (x) => x) => xs.reduce((a, x) => a + f(x), 0);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function view(env, asOf) {
  const a = asOf || env.st.asOf;
  const snap = E.snapshot(env.db, env.st, a);
  return { snap, m: E.metrics(env.db, env.st, snap), asOf: a };
}

// ---------- parsing ----------
export function parseDate(t, env) {
  const { history_start: lo, history_end: hi } = env.db.event;
  const y = lo.slice(0, 4);
  let d = null, m;
  if ((m = t.match(/\b(20\d\d)-(\d\d)-(\d\d)\b/))) d = `${m[1]}-${m[2]}-${m[3]}`;
  else if ((m = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:,?\s+(20\d\d))?\b/))) d = `${m[3] || y}-${String(MONTHS[m[2]]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  else if ((m = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d\d))?\b/))) d = `${m[3] || y}-${String(MONTHS[m[1]]).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  else if ((m = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(20\d\d))?\b/))) d = `${m[3] || y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  else if ((m = t.match(/\b(?:end of |by |in |at )?week\s+(\d{1,2})\b/))) d = E.addDays('2025-01-20', 7 * +m[1] - 1);
  else if (/\b(a |one |last |previous )week (ago|before|earlier)\b|\blast week\b|\bweek[- ]over[- ]week\b/.test(t)) d = E.addDays(env.st.asOf, -7);
  else if (/\bbefore the revised (plan|target)|at the revised (plan|target)|when the (plan|target) was revised\b/.test(t)) d = '2025-03-15';
  else if (/\b(day before|eve of) the (festival|event|fest)\b/.test(t)) d = E.addDays(env.db.event.starts_at.slice(0, 10), -1);
  if (!d || isNaN(Date.parse(d))) return null;
  let note = null;
  if (d < lo) { note = `The dataset starts on ${fmtDate(lo)}; using that date.`; d = lo; }
  if (d > hi) { note = `The dataset ends on ${fmtDate(hi)}; using that date.`; d = hi; }
  return { date: d, note };
}
export function parseMoney(t) {
  const m = t.match(/(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(lakhs?|lacs?|l|k|thousand|cr|crores?)?\b/);
  if (!m) return null;
  let v = parseFloat(m[1].replace(/,/g, ''));
  const u = (m[2] || '').toLowerCase();
  if (/^l/.test(u)) v *= 100000; else if (/^(k|th)/.test(u)) v *= 1000; else if (/^cr/.test(u)) v *= 10000000;
  return v;
}

function lexicon(env, snap) {
  const camps = snap.campaigns.map((c) => ({ id: c.id, name: c.name, words: [c.name.toLowerCase(), ...(CAMPAIGN_ALIASES[c.id] || [])].sort((a, b) => b.length - a.length) }));
  const owners = Object.entries(env.db.owners).map(([id, name]) => ({ id, name, words: [name.toLowerCase(), name.split(' ')[0].toLowerCase()] }));
  const brands = env.db.brands.map((b) => ({ id: b.id, name: b.name, key: b.name.toLowerCase() })).sort((a, b) => b.key.length - a.key.length);
  return { camps, owners, brands };
}

function parse(text, env, snap) {
  let t = ' ' + text.toLowerCase().replace(/[“”"]/g, '').replace(/’/g, "'").replace(/\s+/g, ' ').trim() + ' ';
  const lex = lexicon(env, snap);
  const f = {}; const found = { any: false };
  const take = (re) => { const m = t.match(re); if (m) { t = t.replace(re, ' '); found.any = true; } return m; };
  // opportunity / brand ids
  let m;
  if ((m = t.match(/\b([on]\d{3})\b/))) { f.oppId = m[1].toUpperCase(); found.any = true; }
  // brands (longest first), as whole phrases
  for (const b of lex.brands) { const re = new RegExp(`(^|[^a-z])${esc(b.key)}([^a-z]|$)`); if (re.test(t)) { (f.brand ||= []).push(b.id); t = t.replace(re, ' ⟨brand⟩ '); found.any = true; if (f.brand.length >= 3) break; } }
  // campaigns
  for (const c of lex.camps) for (const w of c.words) { const re = new RegExp(`\\b${esc(w)}\\b`); if (re.test(t)) { (f.campaign ||= []).push(c.id); t = t.replace(re, ' ⟨campaign⟩ '); found.any = true; break; } }
  if (!f.campaign && /\bemails?\b/.test(t) && /\bcampaigns?|channel\b/.test(t)) f.campaign = snap.campaigns.filter((c) => c.channel === 'email').map((c) => c.id);
  // channel groups
  const cold = /\b(cold|outbound)\b/.test(t), warm = /\b(warm|referral|referrals|inbound)\b/.test(t);
  if (cold && warm) f.groupCompare = true; else if (cold) f.group = 'cold'; else if (warm) f.group = 'warm';
  if (cold || warm) found.any = true;
  for (const o of lex.owners) for (const w of o.words) if (new RegExp(`\\b${esc(w)}(?:'s)?\\b`).test(t)) { (f.owner ||= []).includes(o.id) || f.owner.push(o.id); found.any = true; break; }
  for (const [ind, re] of INDUSTRY_WORDS) if (re.test(t)) { (f.industry ||= []).push(ind); found.any = true; }
  if (/\bin[- ]?kind\b/.test(t)) { f.support = 'in_kind'; found.any = true; } else if (/\bcash[- ](deals?|type|partners?|sponsors?|only)\b/.test(t)) { f.support = 'cash'; found.any = true; }
  // qualification statuses (unqualified before qualified)
  const qs = [];
  if (/\b(unqualified|not qualified|disqualified)\b/.test(t)) { qs.push('unqualified'); t = t.replace(/\b(unqualified|not qualified|disqualified)\b/g, ' '); }
  if (/\bqualified\b/.test(t)) qs.push('qualified');
  if (/\bengaged\b/.test(t)) qs.push('engaged');
  if (/\bdormant\b/.test(t)) qs.push('dormant');
  if (/\bunreviewed\b/.test(t)) qs.push('unreviewed');
  if (qs.length) { f.qual = qs; found.any = true; }
  if (/\b(without|no|lack\w*|missing|don'?t have|do not have|not opened|never got|haven'?t opened)\b[^.?]{0,30}\bopportunit/.test(t)) { f.hasOpp = false; found.any = true; }
  // stages
  const st = [];
  for (const [s, re] of STAGE_WORDS) if (re.test(t)) st.push(s);
  if (/\b(open|active|live|in[- ]flight)\b[^.?]{0,12}\b(deals?|pipeline|opportunit\w+)\b|\bopen pipeline\b|\bactive pipeline\b|\bpipeline value\b/.test(t)) { f.open = true; found.any = true; }
  if (/\b(stall\w*|stuck|slipp\w*|idle|stale|aging|ageing|overdue deals?|at[- ]risk)\b/.test(t)) { f.stalled = true; found.any = true; }
  if (/\bclosed\b/.test(t) && !st.includes('lost') && !st.includes('partner_confirmed')) { f.closed = true; found.any = true; }
  if (st.length) { f.stage = st; found.any = true; }
  return { t, f, found, lex };
}

function parseGroupBy(t) {
  const g = t.match(/\b(?:by|per|across|for each|for every|each|every|split by|grouped by|break(?:down| down)?(?: (?:that|it|them|this))?(?: down)? by)\s+(?:the\s+)?(campaigns?|channels?|sources?|owners?|persons?|people|reps?|team members?|members?|stages?|industr\w+|sectors?|categor\w+|support types?|types?|status\w*|qualification\w*|event types?|outcomes?|priorit\w+|brands?|weeks?)/);
  const w = g ? g[1] : (t.match(/\bwhich (campaigns?|channels?|sources?|owners?|persons?|reps?|industr\w+|sectors?|categor\w+|stages?)\b/) || t.match(/\bwho\b.*\b(most|highest|largest|biggest|fewest|least|lowest|best|worst)\b/) && [0, 'owner'] || [])[1];
  if (!w) return null;
  if (/^(campaign|channel|source)/.test(w)) return 'campaign';
  if (/^(owner|person|people|rep|team|member)/.test(w)) return 'owner';
  if (/^stage/.test(w)) return 'stage';
  if (/^(industr|sector|categor)/.test(w)) return 'industry';
  if (/^(support|type)/.test(w)) return 'support_type';
  if (/^(status|qualification)/.test(w)) return 'qual';
  if (/^event/.test(w)) return 'event_type';
  if (/^outcome/.test(w)) return 'outcome';
  if (/^priorit/.test(w)) return 'priority';
  if (/^brand/.test(w)) return 'brand';
  return null;
}

// ---------- generic query executor (also exposed to the LLM as a tool) ----------
const SUBJECTS = ['opportunities', 'brands', 'interactions', 'tasks'];
export function runQuery(env, q) {
  const { snap, m, asOf } = view(env, q.as_of);
  const f = q.filters || {};
  const subject = SUBJECTS.includes(q.subject) ? q.subject : 'opportunities';
  const arr = (x) => (x == null ? null : Array.isArray(x) ? x : [x]);
  const campIds = (() => {
    const xs = arr(f.campaign); if (!xs) return null;
    return xs.map((x) => { const s = String(x).toLowerCase(); const c = snap.campaigns.find((c) => c.id.toLowerCase() === s || c.name.toLowerCase() === s || (CAMPAIGN_ALIASES[c.id] || []).includes(s)) || snap.campaigns.find((c) => c.name.toLowerCase().includes(s)); return c ? c.id : x; });
  })();
  const ownerIds = (() => { const xs = arr(f.owner); if (!xs) return null; return xs.map((x) => { const s = String(x).toLowerCase(); const hit = Object.entries(env.db.owners).find(([id, n]) => id.toLowerCase() === s || n.toLowerCase() === s || n.toLowerCase().split(' ')[0] === s); return hit ? hit[0] : x; }); })();
  const brandIds = (() => { const xs = arr(f.brand); if (!xs) return null; return xs.map((x) => { const s = String(x).toLowerCase(); const b = env.db.brands.find((b) => b.id.toLowerCase() === s || b.name.toLowerCase() === s); return b ? b.id : x; }); })();
  const inds = arr(f.industry)?.map((x) => String(x).toLowerCase());
  let rows;
  if (subject === 'opportunities') {
    rows = snap.opps.filter((o) => (!f.stage || arr(f.stage).includes(o.stage)) && (!f.reached || o.reached >= E.STAGES.indexOf(f.reached)) && (!campIds || campIds.includes(o.campaign_id)) && (!f.group || o.group === f.group)
      && (!ownerIds || ownerIds.includes(o.owner_id)) && (!inds || inds.includes(o.industry.toLowerCase())) && (!f.support || o.support_type === f.support) && (!brandIds || brandIds.includes(o.brand_id))
      && (f.open == null || o.isOpen === !!f.open) && (f.closed == null || (!o.isOpen) === !!f.closed) && (f.stalled == null || o.stalled === !!f.stalled) && (!f.oppId || o.id === f.oppId)
      && (f.min_value == null || o.proposed >= f.min_value) && (f.max_value == null || o.proposed <= f.max_value) && (f.min_days_in_stage == null || o.daysInStage >= f.min_days_in_stage));
  } else if (subject === 'brands') {
    rows = snap.brands.filter((b) => (!f.qual || arr(f.qual).includes(b.qual)) && (!campIds || campIds.includes(b.campaign_id)) && (!f.group || b.group === f.group) && (!ownerIds || ownerIds.includes(b.owner_id))
      && (!inds || inds.includes(b.industry.toLowerCase())) && (f.hasOpp == null || b.hasOpp === !!f.hasOpp) && (f.met == null || b.met === !!f.met) && (f.replied == null || b.replied === !!f.replied) && (!brandIds || brandIds.includes(b.id)));
  } else if (subject === 'interactions') {
    rows = snap.inter.filter((i) => (!f.event_type || arr(f.event_type).includes(i.event_type)) && (!f.outcome || arr(f.outcome).includes(i.outcome)) && (!campIds || campIds.includes(i.campaign_id))
      && (!f.group || snap.campById[i.campaign_id]?.group === f.group) && (!ownerIds || ownerIds.includes(i.owner_id)) && (!brandIds || brandIds.includes(i.brand_id)) && (f.root == null || (!i.origin_id) === !!f.root))
      .map((i) => ({ ...i, campaign: snap.campById[i.campaign_id]?.name || i.campaign_id, owner: E.ownerName(env.db, i.owner_id), brand: env.db.brandById[i.brand_id]?.name || i.brand_id, industry: env.db.brandById[i.brand_id]?.industry }));
  } else {
    rows = env.st.tasks.filter((t) => (!ownerIds || ownerIds.includes(t.owner_id)) && (!f.status || arr(f.status).includes(t.status)) && (!f.priority || arr(f.priority).includes(t.priority))
      && (f.overdue == null || ((t.status !== 'Done' && t.due < asOf) === !!f.overdue)) && (f.open == null || (t.status !== 'Done') === !!f.open) && (!campIds || campIds.includes(t.campaign_id)))
      .map((t) => ({ ...t, owner: E.ownerName(env.db, t.owner_id), campaign: snap.campById[t.campaign_id]?.name || '–', overdue: t.status !== 'Done' && t.due < asOf }));
  }
  const agg = (rs) => {
    const a = { n: rs.length };
    if (subject === 'opportunities') {
      const won = rs.filter((o) => o.stage === 'partner_confirmed'), closed = rs.filter((o) => !o.isOpen);
      Object.assign(a, { proposed: sum(rs, (o) => o.proposed), confirmed: sum(won, (o) => o.confirmed), won: won.length, closed: closed.length, open: rs.length - closed.length,
        win_rate: closed.length ? won.length / closed.length : null, avg_proposed: rs.length ? sum(rs, (o) => o.proposed) / rs.length : null, avg_confirmed: won.length ? sum(won, (o) => o.confirmed) / won.length : null,
        max_days_in_stage: rs.length ? Math.max(...rs.map((o) => o.daysInStage)) : null, stalled: rs.filter((o) => o.stalled).length });
    } else if (subject === 'interactions') Object.assign(a, { brands: new Set(rs.map((i) => i.brand_id)).size, contacts: new Set(rs.map((i) => i.contact_id)).size, attempts: new Set(rs.map((i) => i.attempt_id)).size });
    else if (subject === 'brands') Object.assign(a, { with_opportunity: rs.filter((b) => b.hasOpp).length, met: rs.filter((b) => b.met).length });
    else Object.assign(a, { overdue: rs.filter((t) => t.overdue).length, open: rs.filter((t) => t.status !== 'Done').length });
    return a;
  };
  const total = agg(rows);
  let groups = null;
  if (q.group_by) {
    const key = q.group_by === 'stage' ? (r) => STAGE_LABEL[r.stage] || r.stage || r.status : (r) => r[q.group_by] ?? '–';
    const map = new Map();
    for (const r of rows) { const k = String(key(r)); (map.get(k) || map.set(k, []).get(k)).push(r); }
    groups = [...map.entries()].map(([k, rs]) => ({ key: k, ...agg(rs) }));
    const sk = q.sort || (subject === 'opportunities' ? (f.stage && arr(f.stage).length === 1 && f.stage[0] !== 'partner_confirmed' ? 'proposed' : 'confirmed') : 'n');
    groups.sort((a, b) => ((b[sk] ?? -1) - (a[sk] ?? -1)) || (b.n - a.n));
    if (q.order === 'asc') groups.reverse();
  }
  let list = rows;
  if (subject === 'opportunities') list = [...rows].sort((a, b) => (q.sort === 'days_in_stage' ? b.daysInStage - a.daysInStage : q.sort === 'value' || !q.sort ? (b.confirmed || b.proposed) - (a.confirmed || a.proposed) : 0));
  if (q.order === 'asc' && !q.group_by) list.reverse();
  return { subject, asOf, total, groups, rows: list, m, snap };
}

// ---------- rendering ----------
const A = (o) => ({ scope: 'answer', lines: [], table: null, plan: null, evidence: [], assumptions: [], actions: [], suggest: [], ...o });
const describeFilters = (f, snap, env) => {
  const p = [];
  if (f.stage) p.push('stage = ' + f.stage.map((s) => STAGE_LABEL[s]).join(' or '));
  if (f.open) p.push('open'); if (f.closed) p.push('closed'); if (f.stalled) p.push('stalled beyond stage limit');
  if (f.campaign) p.push('campaign = ' + f.campaign.map((id) => snap.campById[id]?.name || id).join(' or '));
  if (f.group) p.push(f.group + ' channels');
  if (f.owner) p.push('owner = ' + f.owner.map((id) => E.ownerName(env.db, id)).join(' or '));
  if (f.industry) p.push('industry = ' + f.industry.join(' or '));
  if (f.support) p.push('support = ' + f.support.replace('_', '-'));
  if (f.qual) p.push('qualification = ' + f.qual.join(' or '));
  if (f.hasOpp === false) p.push('no opportunity opened');
  if (f.brand) p.push('brand = ' + f.brand.map((id) => env.db.brandById[id]?.name || id).join(', '));
  if (f.event_type) p.push('event = ' + [].concat(f.event_type).join(' or '));
  if (f.outcome) p.push('outcome = ' + [].concat(f.outcome).join(' or '));
  if (f.oppId) p.push('opportunity ' + f.oppId);
  if (f.overdue) p.push('overdue'); if (f.status) p.push('status = ' + [].concat(f.status).join(' or '));
  return p.length ? p.join(', ') : 'no filter';
};
const oppTable = (rows, limit = 12) => ({ cols: ['Brand', 'Stage', 'Value', 'Owner', 'Days in stage', 'Source'], rows: rows.slice(0, limit).map((o) => [o.brand, STAGE_LABEL[o.stage], inr(o.stage === 'partner_confirmed' ? o.confirmed : o.proposed), o.owner, o.isOpen ? String(o.daysInStage) : '–', o.campaign]), more: Math.max(0, rows.length - limit) });

function renderQuery(env, q, r, extra = {}) {
  const f = q.filters || {}, t = r.total, when = fmtDate(r.asOf);
  const a = A({ plan: `${q.measure || 'count'} of ${r.subject}${q.group_by ? ' by ' + q.group_by.replace('_', ' ') : ''} where ${describeFilters(f, r.snap, env)}, as of ${when}` });
  if (r.subject === 'opportunities') {
    const confirmedOnly = f.stage && f.stage.length === 1 && f.stage[0] === 'partner_confirmed';
    const val = confirmedOnly ? t.confirmed : t.proposed, valLabel = confirmedOnly ? 'confirmed value' : 'proposed value';
    if (!t.n) a.lines.push(`**No opportunities** match (${describeFilters(f, r.snap, env)}) as of ${when}.`);
    else if (q.limit && q.measure === 'list') a.lines.push(`${q.limit === 1 ? (q.order === 'asc' ? 'Lowest' : 'Highest') : (q.order === 'asc' ? 'Bottom ' : 'Top ') + Math.min(q.limit, t.n)} by ${q.sort === 'days_in_stage' ? 'days in current stage' : 'value'}, out of ${t.n} matching opportunit${t.n === 1 ? 'y' : 'ies'}: **${r.rows.slice(0, q.limit).map((o) => `${o.brand} (${q.sort === 'days_in_stage' ? o.daysInStage + ' days' : inr(o.confirmed || o.proposed)})`).join(', ')}**.`);
    else if (q.measure === 'avg') a.lines.push(t.won && !confirmedOnly ? `Average confirmed deal is **${inr(t.avg_confirmed)}** across ${t.won} confirmed (${inr(t.confirmed)} in total). Average proposed value across all ${t.n} matching opportunities, open and lost included, is ${inr(t.avg_proposed)}.` : `Average ${valLabel} is **${inr(val / t.n)}** across ${t.n} opportunit${t.n === 1 ? 'y' : 'ies'} (${inr(val)} in total).`);
    else if (confirmedOnly && Object.keys(f).length === 1) a.lines.push(`**${t.n} confirmed partnership${t.n === 1 ? '' : 's'}**, worth **${inr(val)}** in confirmed value.`);
    else if (q.measure === 'win_rate') a.lines.push(t.closed ? `Win rate is **${pct(t.win_rate)}**: ${t.won} confirmed of ${t.closed} closed deals (${t.open} still open are excluded).` : `No closed deals in this slice yet, so there is no win rate. ${t.open} are open.`);
    else a.lines.push(`**${t.n} opportunit${t.n === 1 ? 'y' : 'ies'}** match: **${inr(val)}** ${valLabel}${!confirmedOnly && t.confirmed ? `, of which ${inr(t.confirmed)} is confirmed` : ''}.`);
    if (r.groups) a.table = { cols: [q.group_by === 'owner' ? 'Owner' : q.group_by === 'campaign' ? 'Campaign' : q.group_by.replace('_', ' ').replace(/^./, (c) => c.toUpperCase()), 'Deals', 'Proposed', 'Confirmed', 'Win rate'], rows: r.groups.map((g) => [g.key, String(g.n), inr(g.proposed), g.won ? `${g.won} · ${inr(g.confirmed)}` : '0', g.closed ? pct(g.win_rate) : '–']) };
    else if (t.n && (q.measure === 'list' || t.n <= 12)) a.table = oppTable(r.rows, q.limit || 12);
    if (q.limit && a.table) a.table.more = 0;
    if (q.superlative && r.groups?.length) { const g = r.groups[0]; a.lines.unshift(`**${g.key}** ranks first on ${(q.sort || 'confirmed').replace('_', ' ')}: ${q.sort === 'win_rate' ? pct(g.win_rate) + ` (${g.won}/${g.closed})` : q.sort === 'n' || q.sort === 'stalled' ? g[q.sort] : inr(g[q.sort || 'confirmed'])}.`); }
    a.evidence.push(`${t.n} of ${r.snap.opps.length} opportunities · latest version per opportunity at ${when}`);
  } else if (r.subject === 'brands') {
    a.lines.push(`**${plural(t.n, 'brand')}** match (${describeFilters(f, r.snap, env)}); ${t.with_opportunity} have an opportunity and ${t.met} had a meeting.`);
    if (r.groups) a.table = { cols: [q.group_by.replace('_', ' ').replace(/^./, (c) => c.toUpperCase()), 'Brands', 'With opportunity', 'Meeting held'], rows: r.groups.map((g) => [g.key, String(g.n), String(g.with_opportunity), String(g.met)]) };
    else if (t.n && t.n <= 20) a.table = { cols: ['Brand', 'Industry', 'Status', 'Source', 'Opportunity'], rows: r.rows.map((b) => [b.brand, b.industry, b.qual, b.campaign, b.hasOpp ? 'yes' : 'no']) };
    a.evidence.push(`${t.n} of ${r.snap.brands.length} brands · latest qualification version at ${when}`);
  } else if (r.subject === 'interactions') {
    a.lines.push(`**${plural(t.n, 'interaction event')}** match (${describeFilters(f, r.snap, env)}), covering ${plural(t.brands, 'brand')} and ${plural(t.attempts, 'outreach attempt')}.`);
    if (r.groups) a.table = { cols: [q.group_by.replace('_', ' ').replace(/^./, (c) => c.toUpperCase()), 'Events', 'Brands', 'Attempts'], rows: r.groups.map((g) => [g.key, String(g.n), String(g.brands), String(g.attempts)]) };
    a.evidence.push(`${t.n} of ${r.snap.inter.length} deduplicated interaction events up to ${when}`);
  } else {
    a.lines.push(`**${plural(t.n, 'task')}** match (${describeFilters(f, r.snap, env)}): ${t.open} open, ${t.overdue} overdue against ${when}.`);
    if (r.groups) a.table = { cols: [q.group_by.replace(/^./, (c) => c.toUpperCase()), 'Tasks', 'Open', 'Overdue'], rows: r.groups.map((g) => [g.key, String(g.n), String(g.open), String(g.overdue)]) };
    else if (t.n) a.table = { cols: ['Task', 'Owner', 'Priority', 'Status', 'Due'], rows: r.rows.slice(0, 12).map((x) => [x.title, x.owner, x.priority, x.status, E.fmtDateShort(x.due) + (x.overdue ? ' (overdue)' : '')]) };
    a.evidence.push('Live task board');
  }
  return Object.assign(a, extra);
}

// ---------- high-level answers ----------
function timingNote(snap, m) {
  if (snap.eventOver) return `The festival ended on ${fmtDate(snap.eventEnd)}, ${-snap.daysToEvent - 1} days before this snapshot, so treat the actions as close-out and next-cycle work.`;
  const need = m.velocity.medianCycle ? Math.ceil(m.velocity.medianCycle) : null;
  return `${snap.daysToEvent} days to the festival.${need ? ` A deal takes a median ${m.velocity.medianCycle.toFixed(1)} days from opportunity to confirmation, so anything opened after ${fmtDate(E.addDays(snap.eventStart, -need))} is unlikely to confirm in time.` : ''}`;
}
const taskAction = (env, alert) => {
  const dup = env.st.tasks.find((t) => t.alertKey === alert.id && t.status !== 'Done');
  return dup ? { type: 'noop', label: `Already tracked: ${dup.id} (${E.ownerName(env.db, dup.owner_id)}, ${dup.status})` } : { type: 'task', label: `Add task: ${alert.task.title}`, task: { ...alert.task, source: 'copilot' } };
};

function diagnose(env, v, recommend) {
  const { m, snap } = v, when = fmtDate(v.asOf);
  const s = m.scenario(E.PRESETS.current);
  const goal = m.target.confirmed_partnerships_goal;
  const a = A({ plan: `${recommend ? 'recommendation' : 'bottleneck diagnosis'} from alerts, channel win rates and the target gap, as of ${when}` });
  a.lines.push(`**${m.signedCount} of ${goal} partners confirmed** (${m.target.target_version}), ${inr(m.signedValue)} confirmed value. Expected cash is **${inr(m.expectedCash)}** against a ${inr(env.st.plan.baseCash)} base target: a gap of ${inr(Math.max(0, s.gapBase))}.`);
  const crit = m.alerts.filter((x) => x.severity !== 'info');
  if (!crit.length) a.lines.push('No stage limit, leak or stop rule is currently breached.');
  else {
    a.lines.push(recommend ? 'In priority order:' : 'Where the revenue is stuck, largest first:');
    const order = ['warm-qualified-no-opp', 'stalled-negotiating', 'stalled-proposal'];
    const sorted = [...crit].sort((x, y) => (order.indexOf(x.id) < 0 ? 9 : order.indexOf(x.id)) - (order.indexOf(y.id) < 0 ? 9 : order.indexOf(y.id)));
    sorted.forEach((al, i) => {
      let why = al.detail;
      if (al.id === 'stalled-negotiating') {
        const tw = m.timing.find((x) => x.from === 'negotiating' && x.to === 'partner_confirmed'), tl = m.timing.find((x) => x.from === 'negotiating' && x.to === 'lost');
        why += tw ? ` Every deal that confirmed did so within ${tw.max} days of entering negotiation${tl ? `; every loss came by day ${tl.max}` : ''}.` : '';
        const c = m.byGroup.cold; const ids = new Set(al.oppIds); const allCold = snap.opps.filter((o) => ids.has(o.id)).every((o) => o.group === 'cold');
        if (allCold) why += ` All of them come from cold channels, which have confirmed ${c.signed} of ${c.closed} closed deals.`;
      }
      a.lines.push(`${i + 1}. **${al.title}** (${al.value ? inr(al.value) : 'capacity'}). ${why}`);
      a.actions.push(taskAction(env, al));
    });
  }
  const coldN = m.byCampaign.filter((c) => c.group === 'cold');
  a.lines.push(`Channel mix: cold campaigns took ${pct(m.coldTouchShare)} of first touches (${sum(coldN, (c) => c.rootTouches)} of ${m.rootTouches}) and produced ${inr(m.byGroup.cold.signedValue)} confirmed; warm campaigns produced ${inr(m.byGroup.warm.signedValue)} at a ${pct(m.byGroup.warm.winRate)} win rate.`);
  if (recommend) {
    const b = m.scenario(E.PRESETS.base);
    a.lines.push(`If the ${b.leakBrands} qualified warm brands get opportunities and ${pct(E.PRESETS.base.warmLeakConv)} confirm at their channel's average deal, the model reaches ${b.partners.toFixed(1)} partners and **${inr(b.cash)} cash**.`);
    a.assumptions.push(`${pct(E.PRESETS.base.warmLeakConv)} conversion on newly opened warm opportunities (observed warm win rate is ${pct(m.byGroup.warm.winRate)})`);
  }
  a.lines.push(timingNote(snap, m));
  a.assumptions.push(`Expected cash = cash-type confirmed value × ${pct(env.st.plan.collectionRate)} collection rate; the dataset holds no bank receipts`);
  a.evidence.push(`${snap.opps.length} opportunities, ${snap.brands.length} brands, ${snap.inter.length} interactions at ${when}`, `Stage limits: negotiating ${env.st.plan.thresholds.negotiating}d, proposal ${env.st.plan.thresholds.proposal_sent}d`);
  a.suggest = ['Which owner holds the most stalled value?', 'List the qualified brands without an opportunity', 'What if we close 6 of the negotiating deals?'];
  a.ctx = { subject: 'opportunities', filters: { stalled: true } };
  return a;
}

function targetAnswer(env, v, cashFocus) {
  const { m } = v, when = fmtDate(v.asOf), p = env.st.plan, T = m.target;
  const a = A({ plan: `targets versus actuals as of ${when}` });
  const gapP = T.confirmed_partnerships_goal - m.signedCount, gapQ = T.qualified_brands_goal - m.qualifiedCount;
  if (!cashFocus) a.lines.push(`Dataset goals (${T.target_version}, effective ${fmtDate(T.effective_at)}): **${m.signedCount} of ${T.confirmed_partnerships_goal} confirmed partnerships** (${gapP > 0 ? gapP + ' short' : 'met'}) and **${m.qualifiedCount} of ${T.qualified_brands_goal} qualified brands** (${gapQ > 0 ? gapQ + ' short' : 'met'}).`);
  a.lines.push(`Confirmed value is **${inr(m.signedValue)}** across ${m.signedCount} partners: ${inr(m.cashTypeValue)} cash-type (${m.cashTypeCount} deals) and ${inr(m.inKindValue)} in-kind (${m.inKindCount} deals).`);
  a.lines.push(`Expected cash by the festival is **${inr(m.expectedCash)}** (modelled). That is ${pct(m.expectedCash / p.baseCash)} of the ${inr(p.baseCash)} base target and ${pct(m.expectedCash / p.stretchCash)} of the ${inr(p.stretchCash)} stretch target: ${inr(Math.max(0, p.baseCash - m.expectedCash))} and ${inr(Math.max(0, p.stretchCash - m.expectedCash))} short.`);
  if (m.avgDeal && p.baseCash > m.expectedCash) { const perDeal = m.avgDeal * m.cashShare * p.collectionRate; a.lines.push(`At the current average deal of ${inr(m.avgDeal)} (${inr(perDeal)} cash each after in-kind share and collection), closing the base gap takes about **${Math.ceil((p.baseCash - m.expectedCash) / perDeal)} more confirmed deals**.`); }
  a.lines.push(m.receipts ? `Recorded receipts in this workspace: ${inr(m.receipts)}.` : 'No receipts are recorded: the dataset reports confirmed value only, which it states is not proof of bank receipt.');
  a.assumptions.push(`Collection rate ${pct(p.collectionRate)} and the ${inr(p.baseCash)} / ${inr(p.stretchCash)} cash targets are plan assumptions, editable under Data`);
  a.evidence.push(`${m.signedCount} opportunities at stage Confirmed, summed confirmed_value_inr`, `Targets table: ${env.db.targets.map((t) => `${t.target_version} ${t.qualified_brands_goal}/${t.confirmed_partnerships_goal}`).join('; ')}`);
  a.suggest = ['What closes the gap fastest?', 'Which partners are in-kind?', 'How did confirmed value stand on 15 March?'];
  a.ctx = { subject: 'opportunities', filters: { stage: ['partner_confirmed'] } };
  return a;
}

function channelCompare(env, v, onlyIds) {
  const { m } = v, when = fmtDate(v.asOf);
  const rows = m.byCampaign.filter((c) => !onlyIds || onlyIds.includes(c.id));
  const a = A({ plan: `campaign comparison (touches, replies, meetings, qualified, opportunities, wins) as of ${when}` });
  const w = m.byGroup.warm, c = m.byGroup.cold;
  a.lines.push(`Warm channels: **${w.signed} of ${w.closed} closed deals won (${pct(w.winRate)})**, ${inr(w.signedValue)} confirmed. Cold channels: **${c.signed} of ${c.closed} closed (${pct(c.winRate)})**, ${inr(c.signedValue)} confirmed, with ${c.open} deals still open.`);
  a.table = { cols: ['Campaign', 'Brands touched', 'Met', 'Qualified', 'Opps', 'Won / closed', 'Win rate', 'Confirmed', 'Verdict'], rows: rows.map((r) => [r.name, String(r.brandsTouched), `${r.brandsMet} (${pct(r.meetingRate)})`, String(r.qualified), String(r.opps), `${r.signed} / ${r.closed}`, r.closed ? pct(r.winRate) : '–', inr(r.signedValue), r.verdict]) };
  a.lines.push(`Win rate counts closed deals only (confirmed ÷ confirmed + lost + withdrawn). Cold campaigns used ${pct(m.coldTouchShare)} of first touches.`);
  a.lines.push('Campaign association is observational: it records where a brand was sourced, not proof that the channel caused the outcome.');
  a.evidence.push(`${v.snap.opps.length} opportunities by originating campaign; ${m.rootTouches} first touches`);
  a.suggest = ['Which campaign should we stop?', 'Reply rate by campaign', 'Average deal size for warm channels'];
  a.ctx = { subject: 'opportunities', filters: {}, group_by: 'campaign' };
  return a;
}

function funnelAnswer(env, v, f) {
  const ids = f.campaign || (f.group ? v.snap.campaigns.filter((c) => c.group === f.group).map((c) => c.id) : null);
  const fn = v.m.funnel(ids), a = A({ plan: `funnel${ids ? ' for ' + ids.map((i) => v.snap.campById[i].name).join(', ') : ''} as of ${fmtDate(v.asOf)}` });
  let worst = null;
  a.table = { cols: ['Step', 'Count', 'From previous step'], rows: fn.map((s, i) => { const r = i && fn[i - 1].n ? s.n / fn[i - 1].n : null; if (i > 1 && r != null && (!worst || r < worst.r)) worst = { r, s, prev: fn[i - 1] }; return [s.label, String(s.n), i ? pct(r) : '–']; }) };
  a.lines.push(`End to end, **${fn[8].n} confirmed from ${fn[0].n} brands** (${pct(fn[0].n ? fn[8].n / fn[0].n : null, 1)}), worth ${inr(fn[8].value)}.`);
  if (worst) a.lines.push(`The steepest drop is **${worst.prev.label} → ${worst.s.label}**: ${worst.prev.n} → ${worst.s.n} (${pct(worst.r)}).`);
  a.lines.push('Steps up to Qualified count brands; steps after count opportunities, so one brand with two opportunities appears twice.');
  a.evidence.push('Brands: latest qualification; opportunities: furthest stage reached in history');
  a.ctx = { subject: 'opportunities', filters: ids ? { campaign: ids } : {} };
  return a;
}

function velocityAnswer(env, v) {
  const { m } = v, a = A({ plan: `stage timing from opportunity history as of ${fmtDate(v.asOf)}` });
  if (m.velocity.medianCycle == null) a.lines.push('No confirmed deals yet, so there is no cycle time.');
  else a.lines.push(`Median time from opportunity created to confirmed is **${m.velocity.medianCycle.toFixed(1)} days** (longest ${m.velocity.maxCycle.toFixed(1)}, n = ${m.velocity.n}).`);
  const order = ['prospecting', 'contacted', 'proposal_sent', 'negotiating'];
  a.table = { cols: ['Move', 'Deals', 'Median days', 'Longest'], rows: [...m.timing].sort((x, y) => order.indexOf(x.from) - order.indexOf(y.from)).map((t) => [`${STAGE_LABEL[t.from]} → ${STAGE_LABEL[t.to]}`, String(t.n), t.median.toFixed(1), t.max.toFixed(1)]) };
  a.lines.push(`${m.stalledCount} open deals (${inr(m.stalledValue)}) have now sat longer than any deal that moved on from the same stage.`);
  a.lines.push('First-response time on inbound forms cannot be measured: the dataset logs the brand\'s reply, not the team\'s first response.');
  a.evidence.push('Durations between consecutive stage versions of each opportunity');
  a.ctx = { subject: 'opportunities', filters: { stalled: true } };
  return a;
}

function whatIf(env, v, raw) {
  const { m } = v, p = { ...E.PRESETS.current }; const notes = []; let st = env.st, changed = false, mm;
  const t = raw.toLowerCase();
  if ((mm = t.match(/\b(all|every|\d+)\b(?:\s+(?:of\s+)?(?:the\s+)?(?:\d+\s+)?)?(?:(?:stalled|stuck|open)\s+)?negotiat/))) { p.stalledClosed = mm[1] === 'all' || mm[1] === 'every' ? m.byStage.negotiating.n : +mm[1]; changed = true; }
  if ((mm = t.match(/(\d+)\s*%[^.?]*\b(qualified|warm|leak)/)) || (mm = t.match(/\b(qualified|warm)\b[^.?]*?(\d+)\s*%/))) { p.warmLeakConv = Math.min(1, (+(mm[1].match(/\d+/) ? mm[1] : mm[2])) / 100); changed = true; }
  else if (/\b(open|convert|close)\b[^.?]*\bqualified\b/.test(t)) { p.warmLeakConv = 0.8; changed = true; notes.push('No conversion rate given; used the 80% base-plan assumption.'); }
  if ((mm = t.match(/(\d+)\s+(?:more\s+|extra\s+|additional\s+|new\s+)?(?:warm\s+|alumni\s+)?(?:intros?|introductions?)/))) { p.extraWarmIntros = +mm[1]; changed = true; }
  if ((mm = t.match(/(\d+(?:\.\d+)?)\s+(?:abm|tier[- ]?1|title)\b/))) { p.abmWins = +mm[1]; changed = true; }
  if ((mm = t.match(/collection(?: rate)?\D{0,12}(\d+)\s*%/)) || (mm = t.match(/(\d+)\s*%\s*collection/))) { st = { ...st, plan: { ...st.plan, collectionRate: +mm[1] / 100 } }; changed = true; }
  if (/\bbase (plan|case|target)\b/.test(t)) { Object.assign(p, E.PRESETS.base); changed = true; }
  if (/\bstretch\b/.test(t)) { Object.assign(p, E.PRESETS.stretch); changed = true; }
  const a = A({ plan: `scenario model on live data as of ${fmtDate(v.asOf)}` });
  if (!changed) {
    const b = m.scenario(E.PRESETS.base), s = m.scenario(E.PRESETS.stretch), c = m.scenario(E.PRESETS.current);
    a.lines.push('I could not read a specific change from that, so here are the three saved scenarios.');
    a.table = { cols: ['Scenario', 'Partners', 'Confirmed value', 'Expected cash'], rows: [['Today', c.partners.toFixed(0), inr(c.signed), inr(c.cash)], ['Base plan', b.partners.toFixed(1), inr(b.signed), inr(b.cash)], ['Stretch plan', s.partners.toFixed(1), inr(s.signed), inr(s.cash)]] };
    a.suggest = ['What if we close 6 of the negotiating deals?', 'What if 50% of qualified warm brands convert?', 'What if the collection rate is 80%?'];
  } else {
    const before = E.scenario(m, env.st, E.PRESETS.current), s = E.scenario(m, st, p);
    a.lines.push(`Expected cash moves from ${inr(before.cash)} to **${inr(s.cash)}** (${s.partners.toFixed(1)} partners, ${inr(s.signed)} confirmed value). Against base ${inr(st.plan.baseCash)}: ${s.gapBase > 0 ? inr(s.gapBase) + ' short' : inr(-s.gapBase) + ' above'}. Against stretch ${inr(st.plan.stretchCash)}: ${s.gapStretch > 0 ? inr(s.gapStretch) + ' short' : inr(-s.gapStretch) + ' above'}.`);
    a.table = { cols: ['Component', 'Deals', 'Confirmed value'], rows: s.parts.filter((x) => x.deals > 0).map((x) => [x.label, (+x.deals.toFixed(1)).toString(), inr(x.value)]) };
    a.lines.push(`Cash = confirmed value × ${pct(s.cashShare, 1)} cash share × ${pct(s.collectionRate)} collection.`);
    if (p.stalledClosed) { a.lines.push(`Caution: the negotiating deals average ${inr(s.avgNeg)} and come from channels with a ${pct(m.byGroup.cold.winRate)} historical win rate, so this is an upper bound.`); }
    notes.forEach((n) => a.lines.push(n));
    a.assumptions.push('Scenario figures are projections from stated rates, not observed outcomes');
  }
  a.evidence.push(`Live inputs: ${m.signedCount} confirmed, ${m.scenario(E.PRESETS.base).leakBrands} qualified warm brands without an opportunity, ${m.byStage.negotiating.n} negotiating`);
  return a;
}

function brandProfile(env, v, brandId) {
  const b = v.snap.brands.find((x) => x.id === brandId), d = env.db.brandById[brandId];
  if (!b) return A({ scope: 'insufficient', lines: [`${d ? d.name : brandId} was not yet in the dataset on ${fmtDate(v.asOf)}.`] });
  const opps = v.snap.opps.filter((o) => o.brand_id === brandId), inter = v.snap.inter.filter((i) => i.brand_id === brandId), contacts = env.db.contacts.filter((c) => c.brand_id === brandId);
  const a = A({ plan: `brand record for ${b.brand} (${brandId}) as of ${fmtDate(v.asOf)}` });
  a.lines.push(`**${b.brand}** · ${b.industry} · brand owner ${b.owner}. Qualification: **${b.qual}** since ${b.qualSince ? fmtDate(b.qualSince) : '–'} via ${b.campaign}${b.qualReason ? ` ("${b.qualReason}")` : ''}.`);
  a.lines.push(`${plural(inter.length, 'interaction event')} (${inter.filter((i) => !i.origin_id).length} first touches, ${inter.filter((i) => i.event_type === 'meeting_held').length} meetings held). Contacts: ${contacts.map((c) => `${c.name}, ${c.job_title}`).join('; ') || 'none'}.`);
  if (!opps.length) a.lines.push('No opportunity has been opened for this brand.');
  for (const o of opps) a.lines.push(`${o.id}: **${STAGE_LABEL[o.stage]}** at ${inr(o.stage === 'partner_confirmed' ? o.confirmed : o.proposed)} (${o.support_type.replace('_', '-')}), owner ${o.owner}, source ${o.campaign}. Path: ${o.versions.filter((x, i, arr) => !i || arr[i - 1].stage !== x.stage).map((x) => `${STAGE_LABEL[x.stage]} ${E.fmtDateShort(x.effective_at)}`).join(' → ')}.`);
  const act = env.db.activations.filter((x) => x.brand_id === brandId && x.linked_at <= v.snap.cut);
  if (act.length) a.lines.push(`Linked to attendee campaign ${act.map((x) => x.attendee_campaign_name).join(', ')}. The link records an association, not incremental visitor impact.`);
  if (b.brand === 'Beardo') a.lines.push('The dataset labels Beardo an illustrative case, not a claim about a real business.');
  if (b.qual === 'qualified' && !b.hasOpp) a.actions.push({ type: 'open_opps', label: `Open an opportunity for ${b.brand}`, brandIds: [brandId] });
  a.evidence.push(`brands, contacts, interactions, qualification history and opportunity history for ${brandId}`);
  a.ctx = { subject: 'opportunities', filters: { brand: [brandId] } };
  return a;
}

function changeAnswer(env, v, from) {
  const a0 = view(env, from), m0 = a0.m, m1 = v.m;
  const a = A({ plan: `difference between snapshots ${fmtDate(from)} and ${fmtDate(v.asOf)}` });
  if (from >= v.asOf) { a.lines.push(`${fmtDate(from)} is not earlier than the current snapshot (${fmtDate(v.asOf)}), so there is nothing to compare.`); return a; }
  a.lines.push(`Between ${fmtDate(from)} and ${fmtDate(v.asOf)}: confirmed partners **${m0.signedCount} → ${m1.signedCount}**, confirmed value **${inr(m0.signedValue)} → ${inr(m1.signedValue)}**, qualified brands ${m0.qualifiedCount} → ${m1.qualifiedCount}.`);
  a.table = { cols: ['Stage', fmtDate(from), fmtDate(v.asOf), 'Change'], rows: E.ALL_STAGES.map((s) => [STAGE_LABEL[s], String(m0.byStage[s].n), String(m1.byStage[s].n), (m1.byStage[s].n - m0.byStage[s].n > 0 ? '+' : '') + (m1.byStage[s].n - m0.byStage[s].n)]) };
  const prev = Object.fromEntries(a0.snap.opps.map((o) => [o.id, o.stage]));
  const moved = v.snap.opps.filter((o) => prev[o.id] !== o.stage && (o.stage === 'partner_confirmed' || o.stage === 'lost' || o.stage === 'withdrawn'));
  if (moved.length) a.lines.push(`Closed in the period: ${moved.map((o) => `${o.brand} (${STAGE_LABEL[o.stage].toLowerCase()}, ${inr(o.proposed)})`).slice(0, 14).join(', ')}${moved.length > 14 ? ` and ${moved.length - 14} more` : ''}.`);
  a.lines.push(`First touches in the period: ${m1.rootTouches - m0.rootTouches}.`);
  a.evidence.push('Two independent snapshots; no later version is read into the earlier one');
  return a;
}

const HELP = ['Diagnose revenue bottlenecks', 'Compare channel conversion rates', 'How much cash is confirmed vs target?', 'Which deals is Riya stuck on?', 'How many partners were confirmed as of 15 March?', 'What if we close 6 of the negotiating deals?'];
function outOfScope(kind) {
  const what = kind === 'other' ? 'I do not have data on that topic.' : 'I do not have access to attendee ticketing or event programming data.';
  return A({ scope: 'out_of_scope', plan: 'outside the sponsorship dataset; no figure returned', lines: [`${what} My scope is strictly grounded in the Sponsorship Acquisition Pipeline.`, 'I can answer from brands, contacts, sponsor campaigns, outreach and replies, brand qualification, partner opportunities and their stage history, targets, and this workspace\'s tasks.' + (kind === 'attendee' ? ' The only attendee-side fact I hold is which confirmed sponsors are linked to a named attendee campaign.' : '')], suggest: HELP.slice(0, 3) });
}
function insufficient(env, v, kind, f) {
  const { m } = v, a = A({ scope: 'insufficient', plan: 'in scope, but the dataset lacks the field needed' });
  if (kind === 'loss_reason') {
    a.lines.push('The data cannot answer why. Opportunity history records the stage, value, owner and date of each change, but no loss or withdrawal reason.');
    const rows = v.snap.opps.filter((o) => (o.stage === 'lost' || o.stage === 'withdrawn') && (!f.brand || f.brand.includes(o.brand_id)));
    if (rows.length) { a.lines.push(`What it does show for the ${rows.length} lost or withdrawn deal${rows.length > 1 ? 's' : ''} is in the table.`); a.table = { cols: ['Brand', 'Outcome', 'Value', 'Source', 'Last stage before', 'Date'], rows: rows.map((o) => { const vs = o.versions; const prev = [...vs].reverse().find((x) => x.stage !== o.stage); return [o.brand, STAGE_LABEL[o.stage], inr(o.proposed), o.campaign, prev ? STAGE_LABEL[prev.stage] : '–', E.fmtDateShort(o.stageSince)]; }) }; }
    const all = v.snap.opps.filter((o) => o.stage === 'lost' || o.stage === 'withdrawn');
    if (all.length) { const prevs = {}; all.forEach((o) => { const pv = [...o.versions].reverse().find((x) => x.stage !== o.stage); const k = pv ? STAGE_LABEL[pv.stage] : 'unknown'; prevs[k] = (prevs[k] || 0) + 1; }); const coldN = all.filter((o) => o.group === 'cold').length;
      a.lines.push(`A pattern, not a cause: of all ${all.length} lost or withdrawn deals, ${coldN} were sourced from cold channels and ${all.length - coldN} from warm; the stage before the exit was ${Object.entries(prevs).map(([k, n]) => `${k} (${n})`).join(', ')}.`); }
  } else if (kind === 'receipts') {
    a.lines.push(`The dataset holds no bank receipts. It reports confirmed partnership value (${inr(m.signedValue)}) and states that this is not proof of receipt.`);
    a.lines.push(m.receipts ? `Receipts recorded in this workspace total **${inr(m.receipts)}**.` : 'No receipts have been recorded in this workspace yet; record them on a confirmed deal under Diagnose.');
    a.lines.push(`The modelled figure is ${inr(m.expectedCash)}: ${inr(m.cashTypeValue)} cash-type value × ${pct(env.st.plan.collectionRate)} assumed collection.`);
  } else if (kind === 'spend') {
    a.lines.push('The sponsor dataset has no spend, cost or budget field, so cost per deal and ROI cannot be computed from it.');
    a.lines.push(`Effort is the closest evidence: ${m.rootTouches} first touches produced ${m.signedCount} confirmed partners, or ${(m.rootTouches / Math.max(1, m.signedCount)).toFixed(1)} touches per partner overall. Warm campaigns needed ${(sum(m.byCampaign.filter((c) => c.group === 'warm'), (c) => c.rootTouches) / Math.max(1, m.byGroup.warm.signed)).toFixed(1)} touches per confirmed partner; cold campaigns made ${sum(m.byCampaign.filter((c) => c.group === 'cold'), (c) => c.rootTouches)} touches for ${m.byGroup.cold.signed}.`);
    a.lines.push(`Budgets shown under Decide (${inr(sum(env.st.bets, (b) => b.budget))} across the five bets) are plan assumptions, not recorded spend.`);
  } else if (kind === 'geo') {
    a.lines.push('The dataset has no city or location field, and every brand in it is fictional. Mumbai is the city chosen for the plan; no row can be filtered by it.');
  } else if (kind === 'contact_details') {
    a.lines.push(`The contacts table holds a name, job title and brand for each of the ${env.db.contacts.length} contacts. It has no email address, phone number or profile link.`);
  } else if (kind === 'causal') {
    a.lines.push('The data cannot establish cause. Campaign association is observational, and the activation links state that they record an association, not incremental impact.');
    a.lines.push(`What can be said: warm-sourced deals closed at ${pct(m.byGroup.warm.winRate)} and cold-sourced at ${pct(m.byGroup.cold.winRate)}. That is a correlation with source, with small samples (${m.byGroup.warm.closed} and ${m.byGroup.cold.closed} closed deals).`);
  } else if (kind === 'response_time') {
    a.lines.push('The team\'s first-response time is not in the data. Interactions log when a form came in and when the brand replied or met, not when the team first answered.');
    const c = m.byCampaign.find((x) => x.id === 'SC04'); if (c) a.lines.push(`Closest evidence for the Partner Interest Form: ${c.brandsTouched} brands submitted, ${c.brandsMet} reached a meeting (${pct(c.meetingRate)}), ${c.qualified} qualified, ${c.opps} got an opportunity.`);
  } else {
    a.lines.push('That is about sponsorship, but the dataset has no field that answers it (contract terms, satisfaction, renewals and real-company facts are not recorded).');
  }
  a.evidence.push('Field guide: 87 documented fields across 10 source tables');
  return a;
}

// ---------- action parsing ----------
function parseDue(t, env) {
  const d = parseDate(t, env); if (d) return d.date;
  let m; const asOf = env.st.asOf;
  if (/\btoday\b/.test(t)) return asOf; if (/\btomorrow\b/.test(t)) return E.addDays(asOf, 1);
  if ((m = t.match(/\bin (\d+) days?\b/))) return E.addDays(asOf, +m[1]);
  if (/\bnext week\b/.test(t)) return E.addDays(asOf, 7);
  if ((m = t.match(/\b(?:by|on|due|before|this|next)\s+(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/))) { const want = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(m[1]); const cur = new Date(asOf + 'T00:00:00Z').getUTCDay(); return E.addDays(asOf, ((want - cur + 7) % 7) || 7); }
  return null;
}
function actionIntent(text, env, v, P) {
  const t = text.toLowerCase().trim(); let m;
  if ((m = t.match(/^(?:please\s+)?(?:add|create|make|log|new|open)\s+(?:a\s+|an\s+)?(?:new\s+)?(?:high[- ]priority\s+|urgent\s+)?task\b[\s:,-]*(?:to\s+|for\s+)?(.*)$/)) || (m = t.match(/^(?:please\s+)?remind\s+(?:\w+\s+)?to\s+(.*)$/)) || (m = t.match(/^(?:please\s+)?assign\s+\w+\s+to\s+(.*)$/))) {
    let title = text.trim().slice(text.trim().length - m[1].length).replace(/\b(?:by|due|before|on)\s+(?:\d{1,2}(?:st|nd|rd|th)?\s+\w+|\w+\s+\d{1,2}(?:st|nd|rd|th)?|tomorrow|today|next week|(?:mon|tue|wed|thu|fri|sat|sun)\w*)\b/i, '').replace(/\bin \d+ days?\b/i, '').replace(/\b(high|low|medium)[- ]priority\b/i, '').replace(/\s+/g, ' ').replace(/^[\s:,-]+|[\s.,-]+$/g, '');
    const owner = P.f.owner?.[0];
    if (owner) title = title.replace(new RegExp(`^(?:for\\s+)?${esc(env.db.owners[owner].split(' ')[0])}(?:\\s+${esc(env.db.owners[owner].split(' ')[1] || '')})?\\s+(?:to\\s+)?`, 'i'), '').replace(new RegExp(`\\s+(?:for|to|with owner)\\s+${esc(env.db.owners[owner].split(' ')[0])}(?:\\s+${esc(env.db.owners[owner].split(' ')[1] || '')})?$`, 'i'), '');
    if (title.length < 4) return A({ scope: 'action', lines: ['Tell me what the task is, for example: "Add task for Riya to call Cedar Pantry by Friday".'] });
    title = title.charAt(0).toUpperCase() + title.slice(1);
    const opp = P.f.brand ? v.snap.opps.filter((o) => P.f.brand.includes(o.brand_id)) : [];
    const task = { title, desc: 'Created from the copilot.', owner_id: owner || opp[0]?.owner_id || 'T01', priority: /\b(urgent|high[- ]priority|asap|critical)\b/.test(t) ? 'High' : /\blow[- ]priority\b/.test(t) ? 'Low' : 'Medium', due: parseDue(t, env) || E.addDays(env.st.asOf, 3), campaign_id: P.f.campaign?.[0] || opp[0]?.campaign_id || null, oppIds: opp.length ? opp.map((o) => o.id) : null, source: 'copilot' };
    return A({ scope: 'action', plan: 'task proposal; nothing is saved until you confirm', lines: [`Proposed task: **${task.title}** · owner ${E.ownerName(env.db, task.owner_id)} · ${task.priority} · due ${fmtDate(task.due)}.`, 'Confirm to add it to the board.'], actions: [{ type: 'task', label: `Add task: ${task.title}`, task }] });
  }
  if ((m = t.match(/^(?:please\s+)?(pause|stop|kill|freeze|halt|resume|restart|reactivate|unpause)\b/)) && P.f.campaign) {
    const status = /resume|restart|reactivate|unpause/.test(m[1]) ? 'Active' : /pause|freeze|halt/.test(m[1]) ? 'Paused' : 'Stopped';
    const c = v.m.byCampaign.find((x) => x.id === P.f.campaign[0]);
    return A({ scope: 'action', plan: 'campaign status change; nothing is saved until you confirm', lines: [`${c.name} is currently **${c.status}**: ${c.rootTouches} first touches, ${c.signed} confirmed, ${c.open} open deals (${inr(c.openValue)}). Verdict from the rules: ${c.verdict}. ${c.why}`, `Confirm to mark it **${status}**. Open deals stay in the pipeline.`], actions: [{ type: 'campaign_status', label: `Mark ${c.name} ${status}`, id: c.id, status }] });
  }
  if ((m = t.match(/^(?:please\s+)?(?:mark|move|set|update|change|record)\b/)) && (P.f.brand || P.f.oppId)) {
    const cands = v.snap.opps.filter((o) => (P.f.oppId ? o.id === P.f.oppId : P.f.brand.includes(o.brand_id)));
    if (!cands.length) return A({ scope: 'action', lines: ['That brand has no opportunity to update. Ask me to open one, or use Diagnose.'] });
    const rest = t.slice(t.search(/\b(to|as|at|=|→|->)\b/) > -1 ? t.search(/\b(to|as|at|=|→|->)\b/) : 0);
    let stage = null; for (const [s, re] of STAGE_WORDS) if (re.test(rest)) { stage = s; break; }
    const valM = rest.match(/(?:₹|rs\.?\s*|inr\s*)?(\d[\d,]*(?:\.\d+)?)\s*(lakhs?|lacs?|l|k)\b|(?:₹|rs\.?\s*|inr\s*)(\d[\d,]*)|\b(\d{5,8})\b/);
    const value = valM ? parseMoney(valM[0]) : null;
    const own = /\bowner|assign|reassign\b/.test(t) ? P.f.owner?.[0] : null;
    if (!stage && value == null && !own) return A({ scope: 'action', lines: ['Say what to change: a stage (for example "mark Cedar Pantry as confirmed"), a value ("set Beardo to 2.5L") or an owner.'] });
    const o = cands.find((x) => x.isOpen) || cands[0];
    const patch = {}; if (stage) patch.stage = stage; if (value != null) patch.proposed = value; if (own) patch.owner_id = own;
    const bits = []; if (stage) bits.push(`stage ${STAGE_LABEL[o.stage]} → ${STAGE_LABEL[stage]}`); if (value != null) bits.push(`value ${inr(o.proposed)} → ${inr(value)}`); if (own) bits.push(`owner ${o.owner} → ${E.ownerName(env.db, own)}`);
    return A({ scope: 'action', plan: 'data change proposal; nothing is saved until you confirm', lines: [`Proposed change to **${o.brand}** (${o.id}): ${bits.join(', ')}.`, `It is recorded as a new version dated ${fmtDate(env.st.asOf)}; earlier snapshots are unaffected and every metric recalculates.`], actions: [{ type: 'update_opp', label: `Apply: ${o.brand} ${bits.join(', ')}`, oppId: o.id, patch }] });
  }
  return null;
}

// ---------- main entry ----------
export function ask(text, env, ctx = {}) {
  const raw = String(text || '').trim();
  if (!raw) return A({ lines: ['Ask about the sponsorship pipeline.'], suggest: HELP });
  const dateHit = parseDate(raw.toLowerCase(), env);
  const sinceMode = /\b(since|changed?|difference|compared (to|with)|versus last|vs last|week[- ]over[- ]week|trend|progress(ed)? (since|from)|between)\b/.test(raw.toLowerCase());
  const v = view(env, dateHit && !sinceMode ? dateHit.date : null);
  const P = parse(raw, env, v.snap); const { t, f } = P;
  const finish = (a, q) => { if (dateHit?.note) a.lines.push(dateHit.note); if (dateHit && !sinceMode && dateHit.date !== env.st.asOf) a.lines.push(`Answered for ${fmtDate(dateHit.date)}; the dashboard is set to ${fmtDate(env.st.asOf)}.`); a.ctx = a.ctx || q || ctx.last || null; a.asOf = v.asOf; return a; };

  const act = actionIntent(raw, env, v, P);
  if (act) return finish(act);

  // out of scope (activation links to attendee campaigns stay in scope)
  const actTalk = /\bactivations?\b|\battendee campaigns?\b|\blinked\b/.test(t);
  if (!actTalk) for (const [re, kind] of OUT_OF_SCOPE) if (re.test(t)) return finish(outOfScope(kind));
  if (actTalk) {
    const rows = env.db.activations.filter((x) => x.linked_at <= v.snap.cut);
    const a = A({ plan: `sponsor activations as of ${fmtDate(v.asOf)}`, lines: [`**${plural(rows.length, 'confirmed sponsor')}** ${rows.length === 1 ? 'is' : 'are'} linked to a named attendee campaign.`, 'Each link records an association only. It does not establish incremental visitor impact, and I hold no attendee numbers.'], evidence: ['sponsor_activations table'] });
    a.table = { cols: ['Brand', 'Attendee campaign', 'Linked on', 'Deal value'], rows: rows.map((x) => [env.db.brandById[x.brand_id].name, x.attendee_campaign_name, E.fmtDateShort(x.linked_at), inr(v.snap.opps.find((o) => o.id === x.opp_id)?.confirmed || 0)]) };
    return finish(a);
  }
  // in scope, but the data lacks the field
  if (/\bwhy\b[^?]*\b(lost|lose|losing|withdr\w+|declin\w+|reject\w+|drop\w*|fail\w*|churn\w*|pull\w* out)\b|\b(loss|withdrawal) reasons?\b|\breasons? (for|behind)\b[^?]*\b(loss|lost|withdr\w+)/.test(t)) return finish(insufficient(env, v, 'loss_reason', f));
  if (/\b(bank|receipts?|actually (received|collected|paid)|been paid|payments? received|invoices?|utr|collected so far|money in)\b/.test(t)) return finish(insufficient(env, v, 'receipts', f));
  if (/\b(spend|spent|costs?|cac|roi|budgets?|expenses?|cost per|cpl|return on)\b/.test(t)) return finish(insufficient(env, v, 'spend', f));
  if (/\b(mumbai|delhi|bangalore|bengaluru|pune|hyderabad|chennai|kolkata|city|cities|location|located|region|bkc|lower parel|andheri|headquarter\w*)\b/.test(t)) return finish(insufficient(env, v, 'geo', f));
  if (/\b(email address\w*|phone|mobile number|contact number|whatsapp|linkedin (url|profile))\b/.test(t)) return finish(insufficient(env, v, 'contact_details', f));
  if (/\b(caus\w+|uplift|incremental|attribut\w+|impact of|effect of|drove|because of)\b/.test(t)) return finish(insufficient(env, v, 'causal', f));
  if (/\b(response time|respond\w* time|first response|sla|how (fast|quickly) (do|did) we (respond|reply))\b/.test(t)) return finish(insufficient(env, v, 'response_time', f));
  if (/\b(contract terms?|deliverables? promised|satisfaction|nps|renew\w*|next year|real compan\w+|is \w+ a real|ceo|founders?|valuation|employees|funding|turnover)\b/.test(t)) return finish(insufficient(env, v, 'other', f));
  // a named brand that is not in the dataset: say so instead of answering about something else
  if (!f.brand) {
    const um = raw.match(/\b(?:have|has|is|are|about|with|from|did|does|for|of)\s+((?:[A-Z][\w&'.-]+)(?:\s+[A-Z][\w&'.-]+)?)\s+(?:as\s+(?:a|an|our)?\s*(?:sponsor|partner)|(?:a|an|our)\s+(?:sponsor|partner)|sponsor(?:ing)?|signed|confirmed|deal|partnership)\b/) || raw.match(/\b(?:[Tt]ell me about|[Ss]tatus of|[Ww]hat about|[Uu]pdate on)\s+((?:[A-Z][\w&'.-]+)(?:\s+[A-Z][\w&'.-]+)?)\b/);
    const known = new Set([...env.db.brands.flatMap((b) => b.name.toLowerCase().split(' ')), ...Object.values(env.db.owners).flatMap((n) => n.toLowerCase().split(' ')), ...v.snap.campaigns.flatMap((c) => c.name.toLowerCase().split(' ')), 'linkedin', 'campusfest', 'the', 'our', 'we', 'cold', 'warm']);
    if (um && !um[1].toLowerCase().split(/\s+/).some((w) => known.has(w))) {
      const stem = um[1].toLowerCase().slice(0, 3); const near = env.db.brands.filter((b) => b.name.toLowerCase().startsWith(stem)).slice(0, 4).map((b) => b.name);
      return finish(A({ scope: 'insufficient', plan: 'brand lookup by name; no match, no figure returned', lines: [`No brand named **${um[1]}** exists among the ${env.db.brands.length} brands in the dataset, so I have nothing on it.` + (near.length ? ` Closest names: ${near.join(', ')}.` : ''), 'All brands in the dataset are fictional labels.'], evidence: ['brands table, exact name match'] }));
    }
  }

  // follow-up: inherit the previous query when this one adds only a filter or a grouping
  const groupBy = parseGroupBy(t);
  const followish = /^\s*(and|what about|how about|same for|only|just|now|ok(ay)?|then|also|break|split|group|which of|list them|show them|who owns them|sort)\b|\b(those|them|these|that list|the same)\b/.test(t);

  // high-level intents
  const has = (re) => re.test(t);
  if (has(/\b(what can you (do|answer)|help|what data do you|what do you know|capabilit\w+|how do i use)\b/)) return finish(A({ plan: 'capabilities', lines: ['I answer from the sponsorship dataset and this workspace: brands, contacts, six sponsor campaigns, outreach and replies, qualification history, partner opportunities and their stage history, targets and tasks.', 'I can count, total, average, rank and compare by campaign, owner, stage, industry or date ("as of 15 March"), run what-if scenarios, and propose tasks or data changes for you to confirm.', 'I will say so when the data cannot answer: attendee numbers, programming, spend, bank receipts, loss reasons and locations are not in it.'], suggest: HELP }));
  if (has(/\b(how (is|are|do you|did you) (calculat\w+|comput\w+|defin\w+|measur\w+|model\w*)|definition of|what does .* mean|methodolog\w+|assumptions?|formula|how do you know)\b/)) {
    const p = env.st.plan;
    return finish(A({ plan: 'method and assumptions', lines: ['**Snapshot**: for the selected date I take the latest version of each opportunity and each brand qualification effective on or before the end of that day (IST), after dropping import-retry duplicates by source ID.', '**Win rate**: confirmed ÷ (confirmed + lost + withdrawn). Open deals are excluded.', `**Stalled**: an open deal that has been in its stage longer than the limit (prospecting ${p.thresholds.prospecting}d, contacted ${p.thresholds.contacted}d, proposal ${p.thresholds.proposal_sent}d, negotiating ${p.thresholds.negotiating}d). The limits are the longest any progressing deal took.`, `**Expected cash**: cash-type confirmed value × ${pct(p.collectionRate)} collection rate. This is an assumption; the dataset has no receipts.`, '**Warm / cold**: introductions and the inbound form are warm; email and LinkedIn outreach are cold.', '**Scenario**: confirmed today + newly opened warm opportunities × conversion × channel average deal + other levers, then × cash share × collection rate.'], evidence: [`Dropped duplicates: ${Object.entries(env.db.dedupDropped).map(([k, n]) => `${n} ${k}`).join(', ')}`] }));
  }
  if (has(/\b(duplicat\w+|dedup\w+|data quality|import retr\w+|how many (rows|records)|tables?|dataset size)\b/)) {
    const s = env.db.sourceRows, d = env.db.dedupDropped;
    return finish(A({ plan: 'source table inventory', lines: [`Eight data tables are loaded. Exact repeats of the same source ID (import retries) are dropped before any calculation: ${d.interactions} interactions, ${d.qualification} qualification versions and ${d.opp_history} opportunity versions.`], table: { cols: ['Table', 'Source rows', 'After dedupe'], rows: [['Brands', s.brands, s.brands], ['Sponsor contacts', s.contacts, s.contacts], ['Sponsor campaigns', s.campaigns, s.campaigns], ['Sponsor interactions', s.interactions, s.interactions - d.interactions], ['Brand qualification history', s.qualification, s.qualification - d.qualification], ['Partner opportunities', s.opportunities, s.opportunities], ['Opportunity history', s.opp_history, s.opp_history - d.opp_history], ['Sponsor activations', s.activations, s.activations]].map((r) => r.map(String)) }, evidence: ['Sponsor Dataset.xlsx'] }));
  }
  if (sinceMode && dateHit) return finish(changeAnswer(env, v, dateHit.date));
  if (has(/\bwhat[- ]if\b|\bif we\b|\bsuppose\b|\bscenario\b|\bassum(e|ing)\b|\bwhat happens if\b|\bwould (it|we|that)\b.*\bif\b/)) return finish(whatIf(env, v, raw));
  const wantsRec = has(/\b(what should|what do we do|what to do|recommend\w*|next steps?|prioriti[sz]e|priorities|focus on|double down|which (campaign|channel)s? should we (stop|kill|scale|pause)|should we (stop|kill|scale|pause|keep)|scale or stop|action plan|fix|fastest way|closes? the gap)\b/);
  const wantsDiag = has(/\b(bottlenecks?|diagnos\w+|lagging|behind|what'?s wrong|going wrong|why are we|leak\w*|slippage|health|problems?|issues?|blockers?|where (is|are) (the|we) (revenue|money|losing)|how are we doing|where do we stand|overview|summary|summari[sz]e|status update|state of (the )?(pipeline|play))\b/);
  if (f.campaign && f.campaign.length === 1 && !f.stage && !groupBy && has(/\b(worth|continu\w+|stop|kill|scale|keep|should we|verdict|perform\w*|working|doing|how is|how's|review|assess\w*|evaluate)\b/)) {
    const c = v.m.byCampaign.find((x) => x.id === f.campaign[0]);
    const a = A({ plan: `campaign review for ${c.name} against the scale / change / stop rules, as of ${fmtDate(v.asOf)}` });
    a.lines.push(`**${c.name}: ${c.verdict}.** ${c.why}`);
    a.lines.push(`${c.rootTouches} first touches (${pct(c.touchShare)} of all) to ${c.brandsTouched} brands; ${c.brandsReplied} replied, ${c.brandsMet} met, ${c.qualified} qualified, ${c.opps} opportunities, **${c.signed} confirmed** (${inr(c.signedValue)}), ${c.lost} lost, ${c.withdrawn} withdrawn, ${c.open} open (${inr(c.openValue)}, ${c.stalled} past their stage limit).`);
    if (c.qualifiedNoOpp) a.lines.push(`${c.qualifiedNoOpp} of its qualified brands have no opportunity yet.`);
    const th = env.st.plan.thresholds;
    a.lines.push(`Rules: Scale at 5+ wins and a 70%+ win rate; Stop at ${th.killMinTouches}+ touches with under ${pct(th.killWinRate)} of brands confirmed; Change when 20+ touches bring meetings but no confirmation.`);
    const al = v.m.alerts.find((x) => x.id === 'kill-' + c.id); if (al) a.actions.push(taskAction(env, al));
    if (c.verdict === 'Stop' || c.verdict === 'Change') a.actions.push({ type: 'campaign_status', label: `Mark ${c.name} Paused`, id: c.id, status: 'Paused' });
    a.evidence.push(`${c.interactions} interaction events and ${c.opps} opportunities attributed to ${c.id}`);
    a.ctx = { subject: 'opportunities', filters: { campaign: [c.id] } };
    return finish(a);
  }
  if ((wantsRec || wantsDiag) && !f.brand) {
    if (f.owner || f.campaign) { /* scoped: fall through to a stalled-deal query for that owner or campaign */ f.stalled = true; }
    else return finish(diagnose(env, v, wantsRec));
  }
  if (has(/\bfunnel\b|\bdrop[- ]?offs?\b|\bconversion (by|per|at each|between) (stage|step)|\bstage conversion\b/)) return finish(funnelAnswer(env, v, f));
  if (has(/\b(velocity|cycle time|sales cycle|how long|days? to (close|confirm|sign)|time to (close|confirm|sign)|time in stage|stage (duration|timing)|how (fast|quickly))\b/)) return finish(velocityAnswer(env, v));
  if (f.groupCompare || (has(/\b(compare|comparison|versus|vs\.?)\b/) && (has(/\b(channels?|campaigns?|sources?)\b/) || (f.campaign && f.campaign.length > 1))) || has(/\b(channel|campaign) (performance|conversion|comparison|win rates?)\b|\bconversion rates?\b|\bwin rates? by (campaign|channel)\b|\bbest (channel|campaign)|worst (channel|campaign)|which (channel|campaign)s? (work|perform|convert)/))
    return finish(channelCompare(env, v, f.campaign && f.campaign.length > 1 ? f.campaign : null));
  const cashWord = has(/\bcash\b|\bcollect\w*\b/) && !f.support;
  if ((has(/\b(targets?|goals?|on track|gap|shortfall|vs plan|versus plan|base (case|target)|stretch|how far|are we (there|ahead|behind))\b/) || cashWord) && !f.brand && !f.campaign && !f.owner) return finish(targetAnswer(env, v, cashWord && !has(/\b(target|goal|partners?|qualified)\b/)));
  if (has(/\b(forecast|projection|projected|expected (revenue|value)|weighted pipeline|likely to close)\b/)) {
    const m = v.m, a = A({ plan: `weighted forecast of open pipeline as of ${fmtDate(v.asOf)}` });
    a.lines.push(`Open pipeline is ${m.openCount} deals worth ${inr(m.openValue)} proposed. Weighted by each channel group's historical win rate it is worth **${inr(m.weightedOpen)}**.`);
    a.table = { cols: ['Group', 'Open deals', 'Open value', 'Won / closed', 'Weight used'], rows: ['warm', 'cold'].map((g) => [g, String(m.byGroup[g].open), inr(m.byGroup[g].openValue), `${m.byGroup[g].signed} / ${m.byGroup[g].closed}`, pct(m.byGroup[g].winRateSmoothed)]) };
    a.assumptions.push('Weight = (wins + 1) ÷ (closed + 2), a smoothed historical win rate; it is an estimate, not a recorded outcome');
    return finish(a);
  }
  if (has(/\b(team|workload|capacity|who is (overloaded|busiest)|owner load|bandwidth)\b/) && !f.stage && !f.stalled) {
    const a = A({ plan: `owner workload as of ${fmtDate(v.asOf)}`, lines: ['Deal ownership and logged activity per team member.'] });
    a.table = { cols: ['Owner', 'Open deals', 'Stalled', 'Confirmed', 'Confirmed value', 'Interactions logged', 'Open tasks'], rows: v.m.byOwner.map((o) => [o.name, String(o.open), String(o.stalled), String(o.signed), inr(o.signedValue), String(o.interactions), String(o.openTasks)]) };
    const top = [...v.m.byOwner].sort((x, y) => y.interactions - x.interactions)[0];
    a.lines.push(`${top.name} logged ${top.interactions} of ${v.m.interactionCount} interaction events and owns no opportunities${top.open + top.signed ? '' : ''}: the top-of-funnel load sits with one person.`.replace(' and owns no opportunities', top.opps ? '' : ' and owns no opportunities'));
    a.ctx = { subject: 'opportunities', filters: {}, group_by: 'owner' };
    return finish(a);
  }
  // single brand profile when nothing else is asked
  if (f.brand && f.brand.length === 1 && !groupBy && !has(/\b(how many|how much|total|average|avg|count|list|which)\b/)) return finish(brandProfile(env, v, f.brand[0]));
  if (has(/\bcampaigns?\b/) && has(/\b(list|what are|which are|all|status|running|active|paused|stopped|owners?)\b/) && !f.stage && !groupBy) {
    const a = A({ plan: `campaign register as of ${fmtDate(v.asOf)}`, lines: [`**${plural(v.m.byCampaign.length, 'sponsor campaign')}** on record.`] });
    a.table = { cols: ['Campaign', 'Channel', 'Owner', 'Status', 'First touches', 'Confirmed', 'Verdict'], rows: v.m.byCampaign.map((c) => [c.name, c.channel, E.ownerName(env.db, c.owner_id), c.status, String(c.rootTouches), `${c.signed} · ${inr(c.signedValue)}`, c.verdict]) };
    return finish(a);
  }

  // ---------- generic structured query ----------
  const q = { subject: null, filters: {}, measure: 'count', group_by: groupBy, as_of: v.asOf };
  const copy = ['stage', 'campaign', 'group', 'owner', 'industry', 'support', 'brand', 'open', 'closed', 'stalled', 'oppId', 'qual', 'hasOpp'];
  for (const k of copy) if (f[k] != null) q.filters[k] = f[k];
  const interWords = has(/\b(outreach|emails? (sent|did we send|were sent)|sends?|touch(es)?|attempts?|interactions?|repl(y|ies|ied)|respon(se|ses|ded)|meetings?|opt[- ]?outs?|do[- ]not[- ]contact|introductions? received|form submissions?|delivered|follow[- ]?ups?)\b/);
  const taskWords = has(/\b(tasks?|to-?dos?|action items?|overdue|deadlines?)\b/) && !has(/\boverdue deals?\b/);
  const brandWords = f.qual || f.hasOpp === false || has(/\b(brands?|accounts?|compan(y|ies))\b/) && !has(/\b(deals?|opportunit\w+|pipeline|value|worth|partners?|sponsors?)\b/);
  if (taskWords) {
    q.subject = 'tasks'; q.filters = {}; if (f.owner) q.filters.owner = f.owner; if (f.campaign) q.filters.campaign = f.campaign;
    if (has(/\boverdue\b/)) q.filters.overdue = true; if (has(/\b(open|pending|outstanding|todo|to-do|remaining)\b/)) q.filters.open = true; if (has(/\b(done|completed|finished)\b/)) q.filters.status = ['Done']; if (has(/\bin progress\b/)) q.filters.status = ['In Progress'];
    if (has(/\bhigh[- ]priority|urgent\b/)) q.filters.priority = ['High'];
  } else if (interWords && !f.stage && !f.stalled) {
    q.subject = 'interactions'; q.filters = {}; for (const k of ['campaign', 'group', 'owner', 'brand']) if (f[k] != null) q.filters[k] = f[k];
    if (has(/\breply rates?|response rates?|meeting rates?\b/)) {
      const a = A({ plan: `reply and meeting rates by campaign (brand level) as of ${fmtDate(v.asOf)}`, lines: ['Rates are brands that replied or met ÷ brands touched by the campaign.'] });
      a.table = { cols: ['Campaign', 'Brands touched', 'Replied', 'Positive reply', 'Meeting held', 'Opt-outs'], rows: v.m.byCampaign.filter((c) => !f.campaign || f.campaign.includes(c.id)).map((c) => [c.name, String(c.brandsTouched), `${c.brandsReplied} (${pct(c.replyRate)})`, String(c.brandsPositive), `${c.brandsMet} (${pct(c.meetingRate)})`, String(c.optOuts)]) };
      a.lines.push('A reply is not interest: outcomes include neutral, not interested and wrong contact.');
      return finish(a, { subject: 'interactions', filters: {}, group_by: 'campaign' });
    }
    if (has(/\bemails?\b/) && !q.filters.campaign && !q.filters.group) q.filters.campaign = v.snap.campaigns.filter((c) => c.channel === 'email').map((c) => c.id);
    if (has(/\b(emails?|outreach|sends?|sent)\b/) && !has(/\brepl|respon|meeting|opt/)) q.filters.event_type = ['outreach_sent'];
    else if (has(/\bmeetings? (held|attended|took place)|meetings?\b/)) q.filters.event_type = [has(/\bbooked|scheduled\b/) ? 'meeting_booked' : 'meeting_held'];
    else if (has(/\bopt[- ]?outs?|do[- ]not[- ]contact\b/)) q.filters.event_type = ['opt_out'];
    else if (has(/\brepl(y|ies|ied)|respon(se|ses|ded)\b/)) { q.filters.event_type = ['replied']; if (has(/\bpositive\b/)) q.filters.outcome = ['positive']; if (has(/\bnot interested|negative\b/)) q.filters.outcome = ['not_interested']; }
    else if (has(/\bintroductions?\b/)) q.filters.event_type = ['introduction_received'];
    else if (has(/\bform submissions?\b/)) q.filters.event_type = ['web_inbound'];
    else if (has(/\b(first )?touch(es)?|attempts?\b/)) q.filters.root = true;
  } else if (brandWords) {
    q.subject = 'brands'; q.filters = {}; for (const k of ['campaign', 'group', 'owner', 'industry', 'qual', 'hasOpp', 'brand']) if (f[k] != null) q.filters[k] = f[k];
    if (has(/\bmeeting\b/)) q.filters.met = true;
  } else if (P.found.any || has(/\b(deals?|opportunit\w+|pipeline|partners?|sponsors?|partnerships?|revenue|value)\b/)) {
    q.subject = 'opportunities';
    if (!q.filters.stage && has(/\b(partners?|sponsors?|partnerships?)\b/) && !q.filters.open && !q.filters.stalled && !has(/\b(deals?|opportunit\w+|pipeline)\b/)) q.filters.stage = ['partner_confirmed'];
  }
  // follow-up inheritance
  const supWord = /\b(most|highest|largest|biggest|best|top|oldest|longest|lowest|least|smallest|fewest|worst|newest)\b/.test(t);
  const measureWord = has(/\b(how many|how much|total|sum|average|avg|win rate|close rate|count|number of)\b/) || supWord;
  if (!q.subject && groupBy && measureWord && !followish) q.subject = 'opportunities';
  const addsSomething = P.found.any || !!groupBy || supWord;
  if (ctx.last && (followish || (!q.subject && addsSomething))) {
    const base = ctx.last; const sameSubject = !q.subject || q.subject === base.subject || followish;
    if (sameSubject) { const merged = { ...base, filters: { ...base.filters } }; const ok = base.subject === 'opportunities' ? copy : base.subject === 'brands' ? ['campaign', 'group', 'owner', 'industry', 'qual', 'hasOpp', 'brand'] : ['campaign', 'group', 'owner', 'brand'];
      for (const k of ok) if (f[k] != null) merged.filters[k] = f[k];
      if (groupBy) { merged.group_by = groupBy; if (!f[groupBy]) delete merged.filters[groupBy]; } else if (supWord || has(/\b(list|show|which are|which ones)\b/)) merged.group_by = null; else if (Object.keys(f).some((k) => ok.includes(k))) merged.group_by = base.group_by && f[base.group_by] ? null : base.group_by;
      merged.as_of = v.asOf; Object.assign(q, merged); q.inherited = true; }
  }
  if (!q.subject) {
    return finish(A({ scope: 'unknown', plan: 'no metric or entity recognised; no figure returned', lines: ['I could not map that to anything in the sponsorship data, so I will not guess.', 'I work from brands, campaigns, outreach, qualification, opportunities, targets and tasks. Try one of these, or rephrase with a stage, campaign, owner or date.'], suggest: HELP }));
  }
  // measure
  if (has(/\b(average|avg|mean)\b/)) q.measure = 'avg'; else if (has(/\b(win rate|close rate|closing rate|conversion|convert\w*|success rate)\b/)) q.measure = 'win_rate';
  else if (has(/\b(list|show|which|who are|names?|what are)\b/)) q.measure = 'list'; else if (has(/\b(how much|total|sum|value|worth|amount|revenue)\b/)) q.measure = 'sum';
  if (has(/\b(share|percent\w*|proportion|what %|fraction)\b|%/) && q.subject === 'opportunities' && !q.group_by) {
    const num = runQuery(env, q); const baseF = {}; if (q.filters.stage && Object.keys(q.filters).length > 1) baseF.stage = q.filters.stage; else if (q.filters.open) baseF.open = true;
    const den = runQuery(env, { ...q, filters: baseF }); const conf = (q.filters.stage || []).includes('partner_confirmed') || q.filters.support;
    const nv = conf ? num.total.confirmed : num.total.proposed, dv = conf ? den.total.confirmed : den.total.proposed;
    const a = A({ plan: `share: (${describeFilters(q.filters, v.snap, env)}) ÷ (${describeFilters(baseF, v.snap, env)}), as of ${fmtDate(v.asOf)}` });
    a.lines.push(`By value: **${pct(dv ? nv / dv : null, 1)}** (${inr(nv)} of ${inr(dv)} ${conf ? 'confirmed' : 'proposed'}). By count: **${pct(den.total.n ? num.total.n / den.total.n : null, 1)}** (${num.total.n} of ${den.total.n} deals).`);
    a.evidence.push(`Numerator ${num.total.n} opportunities, denominator ${den.total.n}`);
    return finish(a, q);
  }
  const sup = t.match(/\b(most|highest|largest|biggest|best|top|oldest|longest|lowest|least|smallest|fewest|worst|newest)\b/);
  if (sup) {
    const asc = /lowest|least|smallest|fewest|worst|newest/.test(sup[1]);
    if (q.group_by) { q.superlative = true; q.order = asc ? 'asc' : 'desc'; q.sort = q.measure === 'win_rate' || has(/\bwin rate|convert/) ? 'win_rate' : q.subject !== 'opportunities' ? 'n' : has(/\bstall|stuck/) ? (has(/\bvalue|₹|worth\b/) ? 'proposed' : 'stalled') : has(/\b(deals|count|number|many)\b/) ? 'n' : q.filters.stage && !q.filters.stage.includes('partner_confirmed') || q.filters.open || q.filters.stalled ? 'proposed' : 'confirmed'; }
    else if (q.subject === 'opportunities') { q.measure = 'list'; q.sort = /oldest|longest|newest/.test(sup[1]) ? 'days_in_stage' : 'value'; q.order = asc ? 'asc' : 'desc'; const n = t.match(/\btop (\d+)\b/); q.limit = n ? +n[1] : has(/\b(deals|sponsors|partners|ones|opportunities)\b/) ? 5 : 1; if (/oldest|longest|newest/.test(sup[1]) && q.filters.open == null && !q.filters.stage) q.filters.open = true; }
  }
  const r = runQuery(env, q);
  const out = renderQuery(env, q, r);
  if (q.inherited) out.plan += ' (carried over from your previous question)';
  if (q.subject === 'opportunities' && (q.filters.owner || q.filters.campaign) && r.total.stalled) {
    const rows = r.rows.filter((o) => o.stalled); const who = q.filters.owner?.length === 1 ? q.filters.owner[0] : rows[0].owner_id;
    out.actions.push({ type: 'task', label: `Add task: Clear ${rows.length} stalled deal${rows.length > 1 ? 's' : ''} (${E.ownerName(env.db, who)})`, task: { title: `Clear ${rows.length} stalled deal${rows.length > 1 ? 's' : ''}: confirm or mark lost`, desc: rows.map((o) => `${o.brand} (${STAGE_LABEL[o.stage]}, ${o.daysInStage}d)`).join(', '), owner_id: who, priority: 'High', dueInDays: 2, oppIds: rows.map((o) => o.id), source: 'copilot' } });
  } else if (q.subject === 'opportunities' && q.filters.stalled && r.total.n) { const al = v.m.alerts.find((x) => x.id === 'stalled-negotiating'); if (al && (!q.filters.stage || q.filters.stage.includes('negotiating'))) out.actions.push(taskAction(env, al)); }
  if (q.subject === 'brands' && q.filters.hasOpp === false && (q.filters.qual || []).includes('qualified') && r.total.n) { const al = v.m.alerts.find((x) => x.id === 'warm-qualified-no-opp'); if (al) out.actions.push(taskAction(env, al)); }
  if (q.subject === 'opportunities' && q.filters.stage?.length === 1 && q.filters.stage[0] === 'negotiating' && r.total.n && !out.actions.length) { const al = v.m.alerts.find((x) => x.id === 'stalled-negotiating'); if (al) out.actions.push(taskAction(env, al)); }
  delete q.superlative; delete q.inherited; delete q.limit; delete q.order; delete q.sort;
  return finish(out, q);
}

// ---------- optional LLM layer: Claude plans, the engine computes ----------
export function llmBrief(env) {
  const { m, snap } = view(env); const p = env.st.plan;
  const data = {
    as_of: snap.asOf, event: env.db.event, dataset_goal: m.target, plan_assumptions: { base_cash: p.baseCash, stretch_cash: p.stretchCash, collection_rate: p.collectionRate, stage_limits_days: p.thresholds },
    totals: { confirmed_partners: m.signedCount, confirmed_value: m.signedValue, cash_type_value: m.cashTypeValue, in_kind_value: m.inKindValue, expected_cash_modelled: Math.round(m.expectedCash), qualified_brands: m.qualifiedCount, brands: m.brandsCount, opportunities: m.oppCount, interactions: m.interactionCount, first_touches: m.rootTouches },
    by_stage: m.byStage, warm: m.byGroup.warm, cold: m.byGroup.cold,
    campaigns: m.byCampaign.map((c) => ({ id: c.id, name: c.name, channel: c.channel, group: c.group, owner: E.ownerName(env.db, c.owner_id), status: c.status, first_touches: c.rootTouches, brands_touched: c.brandsTouched, brands_met: c.brandsMet, qualified: c.qualified, qualified_without_opportunity: c.qualifiedNoOpp, opportunities: c.opps, confirmed: c.signed, lost: c.lost, withdrawn: c.withdrawn, open: c.open, confirmed_value: c.signedValue, verdict: c.verdict })),
    alerts: m.alerts.map((a) => ({ id: a.id, severity: a.severity, title: a.title, value: a.value, detail: a.detail })),
    owners: env.db.owners, open_tasks: env.st.tasks.filter((t) => t.status !== 'Done').map((t) => ({ id: t.id, title: t.title, owner: E.ownerName(env.db, t.owner_id), due: t.due })),
  };
  return [
    'You are the embedded analyst of a sponsorship pipeline command center for a college festival. Answer ONLY from the JSON below and from tool results.',
    'Rules: (1) Never state a number that is not in the JSON or a tool result; call run_query or run_scenario to compute anything else. (2) If the data cannot answer (attendee or ticket numbers, programming, spend, bank receipts, loss reasons, locations, contact details), set cannot_answer true and say what is missing; for attendee, ticket or programming questions begin with exactly: "I do not have access to attendee ticketing or event programming data. My scope is strictly grounded in the Sponsorship Acquisition Pipeline." (3) Separate evidence from assumptions: expected cash and scenarios are modelled. (4) Propose at most three tasks, each traceable to the evidence; the user confirms them. (5) Amounts are INR; write lakhs as ₹7.2L.',
    'Reply with only a JSON object: {"answer": string (plain text, short paragraphs, may use **bold**), "evidence": string[], "assumptions": string[], "cannot_answer": boolean, "actions": [{"title": string, "desc": string, "owner": one of the owner names, "priority": "High"|"Medium"|"Low", "due_in_days": number}]}',
    'DATA: ' + JSON.stringify(data),
  ].join('\n\n');
}
export function llmTools(getEnv) {
  const slim = (r) => ({ subject: r.subject, as_of: r.asOf, total: r.total, groups: r.groups?.slice(0, 20), rows: r.rows.slice(0, 25).map((x) => r.subject === 'opportunities' ? { id: x.id, brand: x.brand, stage: x.stage, proposed: x.proposed, confirmed: x.confirmed, owner: x.owner, campaign: x.campaign, industry: x.industry, support_type: x.support_type, days_in_stage: x.daysInStage, stalled: x.stalled } : r.subject === 'brands' ? { id: x.id, brand: x.brand, industry: x.industry, qualification: x.qual, source_campaign: x.campaign, has_opportunity: x.hasOpp, meeting_held: x.met } : r.subject === 'interactions' ? { brand: x.brand, campaign: x.campaign, event_type: x.event_type, outcome: x.outcome, at: x.occurred_at } : { id: x.id, title: x.title, owner: x.owner, status: x.status, due: x.due, overdue: x.overdue }) });
  return [
    { name: 'run_query', description: 'Count, total and list live records. Returns {total, groups, rows(max 25)}. Use for any figure not already in DATA, including figures at an earlier date via as_of.',
      inputSchema: { type: 'object', properties: { subject: { type: 'string', enum: SUBJECTS }, as_of: { type: 'string', description: 'YYYY-MM-DD snapshot date; omit for the dashboard date' }, group_by: { type: 'string', description: 'campaign | owner | stage | industry | support_type | group | qual | event_type | outcome | status' }, filters: { type: 'object', description: 'opportunities: stage[], campaign[], group(warm|cold), owner[], industry[], support(cash|in_kind), brand[], open, closed, stalled, min_value, max_value. brands: qual[], campaign[], hasOpp, met, industry[]. interactions: event_type[], outcome[], campaign[], root. tasks: owner[], status[], overdue, open.' } }, required: ['subject'] },
      execute: (input) => slim(runQuery(getEnv(), { subject: String(input.subject), as_of: input.as_of ? String(input.as_of).slice(0, 10) : undefined, group_by: input.group_by ? String(input.group_by) : null, filters: (input.filters && typeof input.filters === 'object') ? input.filters : {} })) },
    { name: 'run_scenario', description: 'Projects partners, confirmed value and expected cash under stated levers. Returns the totals and each component. Results are modelled, not observed.',
      inputSchema: { type: 'object', properties: { warm_leak_conversion: { type: 'number', description: '0-1 share of qualified warm brands without an opportunity that confirm' }, stalled_negotiations_closed: { type: 'number' }, extra_warm_intros: { type: 'number' }, abm_wins: { type: 'number' } } },
      execute: (input) => { const env = getEnv(); const { m } = view(env); const s = E.scenario(m, env.st, { ...E.PRESETS.current, warmLeakConv: Math.max(0, Math.min(1, Number(input.warm_leak_conversion) || 0)), stalledClosed: Number(input.stalled_negotiations_closed) || 0, extraWarmIntros: Number(input.extra_warm_intros) || 0, abmWins: Number(input.abm_wins) || 0 }); return { partners: +s.partners.toFixed(1), confirmed_value: Math.round(s.signed), expected_cash: Math.round(s.cash), gap_to_base: Math.round(s.gapBase), gap_to_stretch: Math.round(s.gapStretch), components: s.parts.map((x) => ({ label: x.label, deals: +x.deals.toFixed(1), value: Math.round(x.value) })) }; } },
  ];
}
export function fromLLM(obj, env) {
  const o = obj && typeof obj === 'object' ? obj : {};
  const owners = Object.entries(env.db.owners);
  const a = A({ scope: o.cannot_answer ? 'insufficient' : 'answer', plan: 'answered by Claude from the live snapshot and engine tools', via: 'claude' });
  a.lines = String(o.answer || '').split(/\n+/).map((s) => s.trim()).filter(Boolean).slice(0, 14);
  a.evidence = (Array.isArray(o.evidence) ? o.evidence : []).map(String).slice(0, 5);
  a.assumptions = (Array.isArray(o.assumptions) ? o.assumptions : []).map(String).slice(0, 4);
  a.actions = (Array.isArray(o.actions) ? o.actions : []).slice(0, 3).filter((x) => x && x.title).map((x) => { const own = owners.find(([, n]) => n.toLowerCase() === String(x.owner || '').toLowerCase()); return { type: 'task', label: `Add task: ${String(x.title).slice(0, 120)}`, task: { title: String(x.title), desc: String(x.desc || ''), owner_id: own ? own[0] : 'T01', priority: ['High', 'Medium', 'Low'].includes(x.priority) ? x.priority : 'Medium', dueInDays: Math.max(0, Math.min(30, Number(x.due_in_days) || 3)), source: 'copilot' } }; });
  return a;
}
