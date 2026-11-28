// Growth Center analytics engine. Pure functions: no DOM, no storage.
// Every number the UI or the copilot shows is computed here from the raw
// source tables plus the user's own edits, as of a selected date.

export const STAGES = ['prospecting', 'contacted', 'proposal_sent', 'negotiating', 'partner_confirmed'];
export const OPEN_STAGES = ['prospecting', 'contacted', 'proposal_sent', 'negotiating'];
export const ALL_STAGES = [...STAGES, 'lost', 'withdrawn'];
export const STAGE_LABEL = {
  prospecting: 'Prospecting', contacted: 'Contacted', proposal_sent: 'Proposal sent',
  negotiating: 'Negotiating', partner_confirmed: 'Confirmed', lost: 'Lost', withdrawn: 'Withdrawn',
};
export const QUAL_STATUSES = ['qualified', 'engaged', 'unreviewed', 'dormant', 'unqualified'];
const RANK = { prospecting: 0, contacted: 1, proposal_sent: 2, negotiating: 3, partner_confirmed: 4 };
export const groupOfChannel = (ch) => (ch === 'introduction' || ch === 'web_inbound' ? 'warm' : 'cold');

// ---------- dates (all timestamps are IST wall-clock ISO strings; compared as text) ----------
export const endOfDay = (d) => d + 'T23:59:59';
const ms = (ts) => Date.parse((ts.length === 10 ? ts + 'T00:00:00' : ts) + 'Z');
export const daysBetween = (a, b) => (ms(b) - ms(a)) / 86400000;
export const addDays = (d, n) => new Date(ms(d) + n * 86400000).toISOString().slice(0, 10);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtDate = (d) => { const [y, m, dd] = d.slice(0, 10).split('-'); return `${+dd} ${MONTHS[+m - 1]} ${y}`; };
export const fmtDateShort = (d) => { const [, m, dd] = d.slice(0, 10).split('-'); return `${+dd} ${MONTHS[+m - 1]}`; };

// ---------- money ----------
export function inr(n, opts = {}) {
  if (n == null || isNaN(n)) return '–';
  const v = Math.round(n);
  if (opts.exact) return '₹' + v.toLocaleString('en-IN');
  const a = Math.abs(v);
  if (a >= 100000) return '₹' + (v / 100000).toFixed(a >= 10000000 ? 1 : 2).replace(/\.?0+$/, '') + 'L';
  if (a >= 1000) return '₹' + (v / 1000).toFixed(a % 1000 === 0 ? 0 : 1).replace(/\.0$/, '') + 'k';
  return '₹' + v;
}
export const pct = (x, d = 0) => (x == null || isNaN(x) ? '–' : (x * 100).toFixed(d) + '%');
const median = (xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const sum = (xs, f = (x) => x) => xs.reduce((a, x) => a + f(x), 0);

// ---------- hydrate raw tables into objects ----------
export function hydrate(raw) {
  const db = { event: raw.event, targets: raw.targets, owners: raw.owners, sourceRows: raw.source_rows, dedupDropped: raw.dedup_dropped, activationNote: raw.activation_note };
  db.brands = raw.brands.map(([id, name, industry, owner_id, created_at]) => ({ id, name, industry, owner_id, created_at }));
  db.brandById = Object.fromEntries(db.brands.map((b) => [b.id, b]));
  db.contacts = raw.contacts.map(([id, name, job_title, brand_id, created_at]) => ({ id, name, job_title, brand_id, created_at }));
  db.contactById = Object.fromEntries(db.contacts.map((c) => [c.id, c]));
  db.campaigns = raw.campaigns.map((c) => ({ ...c, group: groupOfChannel(c.channel), source: 'dataset' }));
  db.interactions = raw.interactions.map(([id, attempt_id, origin_id, brand_id, contact_id, campaign_id, owner_id, event_type, outcome, occurred_at, s]) =>
    ({ id, attempt_id, origin_id, brand_id, contact_id, campaign_id, owner_id, event_type, outcome, occurred_at, summary: raw.summaries[s] }));
  db.qualification = raw.qualification.map(([id, brand_id, status, campaign_id, effective_at, r]) => ({ id, brand_id, status, campaign_id, effective_at, reason: raw.reasons[r] }));
  db.opps = raw.opportunities.map(([id, name, brand_id, contact_id, campaign_id, support_type, created_at]) => ({ id, name, brand_id, contact_id, campaign_id, support_type, created_at, source: 'dataset' }));
  db.history = raw.opp_history.map(([id, opp_id, stage, proposed, confirmed, owner_id, effective_at]) => ({ id, opp_id, stage, proposed, confirmed, owner_id, effective_at, source: 'dataset' }));
  db.activations = raw.activations.map(([id, brand_id, opp_id, attendee_campaign_id, attendee_campaign_name, linked_at]) => ({ id, brand_id, opp_id, attendee_campaign_id, attendee_campaign_name, linked_at }));
  return db;
}

// ---------- user state (everything the team can change; persisted) ----------
export const DEFAULT_BETS = [
  { id: 'B2', name: 'Warm-lead SLA desk', move: 'Double down', reach: 6, impact: 76.6, confidence: 0.9, effort: 1, budget: 0, feasibility: 'High' },
  { id: 'B3', name: 'Creator-packaged activations', move: 'Double down', reach: 6, impact: 69.8, confidence: 0.8, effort: 2, budget: 45000, feasibility: 'High' },
  { id: 'B1', name: 'Alumni & CXO warm-intro sprint', move: 'Double down', reach: 8, impact: 87.2, confidence: 0.7, effort: 3, budget: 60000, feasibility: 'Medium' },
  { id: 'B4', name: 'LinkedIn ABM on 15 named accounts', move: 'Pivot', reach: 15, impact: 20, confidence: 0.3, effort: 3, budget: 25000, feasibility: 'Medium' },
  { id: 'B5', name: 'Cold email blasts', move: 'Stop', reach: 91, impact: 0, confidence: 0.9, effort: 4, budget: 0, feasibility: 'High' },
];
export const rice = (b) => (b.effort > 0 ? (b.reach * b.impact * b.confidence) / b.effort : 0);

export function defaultState(db) {
  const end = db.event.history_end;
  return {
    v: 3,
    asOf: end,
    oppVersions: [],
    newOpps: [],
    receipts: {},
    campaignMeta: {},
    newCampaigns: [],
    seq: 6,
    tasks: [
      { id: 'T-001', title: 'Reconcile deliverables for in-kind partners', desc: 'Confirm what each in-kind partner supplies and when; in-kind value is not cash.', campaign_id: null, owner_id: 'T05', priority: 'Medium', status: 'In Progress', due: addDays(end, 2), source: 'seed' },
      { id: 'T-002', title: 'Send sponsor report to confirmed partners', desc: 'One page per partner: deliverables met, photos, next-cycle offer.', campaign_id: null, owner_id: 'T03', priority: 'High', status: 'Todo', due: addDays(end, 5), source: 'seed' },
      { id: 'T-003', title: 'Weekly pipeline review: update every open deal stage', desc: 'Each owner confirms stage and next step for their open deals.', campaign_id: null, owner_id: 'T01', priority: 'Medium', status: 'Done', due: addDays(end, -2), source: 'seed' },
      { id: 'T-004', title: 'Draft alumni intro request list (BKC, Lower Parel, Andheri)', desc: 'Named decision makers reachable through alumni and existing partners.', campaign_id: 'SC02', owner_id: 'T01', priority: 'Medium', status: 'Todo', due: addDays(end, 8), source: 'seed' },
      { id: 'T-005', title: 'Audit Partner Interest Form response times', desc: 'Dataset has no first-response timestamp; start logging it.', campaign_id: 'SC04', owner_id: 'T02', priority: 'Low', status: 'Todo', due: addDays(end, 4), source: 'seed' },
    ],
    plan: {
      baseCash: 2650000, stretchCash: 3500000, basePartners: 34, stretchPartners: 42,
      collectionRate: 0.95,
      thresholds: { prospecting: 3, contacted: 4, proposal_sent: 5, negotiating: 6, qualifiedNoOppDays: 2, killMinTouches: 75, killWinRate: 0.02 },
      scenario: { warmLeakConv: 0.8, stalledClosed: 0, extraWarmIntros: 0, abmWins: 0, abmDeal: 200000 },
    },
    bets: DEFAULT_BETS.map((b) => ({ ...b })),
    log: [],
  };
}

export const allCampaigns = (db, st) => [
  ...db.campaigns.map((c) => ({ ...c, status: 'Active', budget: 0, ...(st.campaignMeta[c.id] || {}) })),
  ...st.newCampaigns.map((c) => ({ ...c, group: c.group || groupOfChannel(c.channel), source: 'user' })),
];
export const ownerName = (db, id) => db.owners[id] || id || 'Unassigned';

// ---------- snapshot: latest eligible version of every entity at the cutoff ----------
export function snapshot(db, st, asOf = st.asOf) {
  const cut = endOfDay(asOf);
  const campaigns = allCampaigns(db, st);
  const campById = Object.fromEntries(campaigns.map((c) => [c.id, c]));
  const versions = {};
  const push = (h, i) => { if (h.effective_at <= cut) (versions[h.opp_id] ||= []).push({ ...h, _i: i }); };
  db.history.forEach((h, i) => push(h, i));
  st.oppVersions.forEach((h, i) => push(h, 1e6 + i));
  const oppDefs = [...db.opps, ...st.newOpps];
  const opps = [];
  for (const o of oppDefs) {
    const vs = (versions[o.id] || []).sort((a, b) => (a.effective_at < b.effective_at ? -1 : a.effective_at > b.effective_at ? 1 : a._i - b._i));
    if (!vs.length) continue;
    const cur = vs[vs.length - 1];
    let k = vs.length - 1;
    while (k > 0 && vs[k - 1].stage === cur.stage) k--;
    let reached = -1, firstConfirmedAt = null;
    for (const v of vs) {
      if (RANK[v.stage] != null) reached = Math.max(reached, RANK[v.stage]);
      if (v.stage === 'partner_confirmed' && !firstConfirmedAt) firstConfirmedAt = v.effective_at;
    }
    const brand = db.brandById[o.brand_id] || { name: o.brand_name || o.name, industry: 'Unknown' };
    const camp = campById[o.campaign_id] || { name: 'Unattributed', group: 'cold', channel: 'unknown' };
    const isOpen = OPEN_STAGES.includes(cur.stage);
    const daysInStage = Math.floor(daysBetween(vs[k].effective_at, cut));
    opps.push({
      id: o.id, name: o.name, brand_id: o.brand_id, brand: brand.name, industry: brand.industry,
      campaign_id: o.campaign_id, campaign: camp.name, group: camp.group, channel: camp.channel,
      support_type: o.support_type, contact_id: o.contact_id, created_at: o.created_at, source: o.source || 'user',
      stage: cur.stage, proposed: cur.proposed, confirmed: cur.stage === 'partner_confirmed' ? cur.confirmed : 0,
      owner_id: cur.owner_id, owner: ownerName(db, cur.owner_id), stageSince: vs[k].effective_at, daysInStage,
      isOpen, reached, firstConfirmedAt, everConfirmed: !!firstConfirmedAt,
      cycleDays: firstConfirmedAt ? daysBetween(o.created_at, firstConfirmedAt) : null,
      versions: vs, edited: vs.some((v) => v.source === 'user'),
      stalled: isOpen && daysInStage > (st.plan.thresholds[cur.stage] ?? 99),
      received: st.receipts[o.id] || 0,
    });
  }
  // brand qualification: latest version per brand
  const qual = {};
  for (const q of db.qualification) if (q.effective_at <= cut) { const p = qual[q.brand_id]; if (!p || q.effective_at >= p.effective_at) qual[q.brand_id] = q; }
  const inter = db.interactions.filter((i) => i.occurred_at <= cut);
  const oppBrands = new Set(opps.map((o) => o.brand_id));
  const touched = {}, met = new Set(), replied = new Set(), positive = new Set();
  for (const i of inter) {
    (touched[i.brand_id] ||= new Set()).add(i.campaign_id);
    if (i.event_type === 'meeting_held') met.add(i.brand_id);
    if (i.event_type === 'replied') { replied.add(i.brand_id); if (i.outcome === 'positive') positive.add(i.brand_id); }
  }
  const brands = db.brands.filter((b) => b.created_at <= cut).map((b) => {
    const q = qual[b.id];
    const qc = q ? campById[q.campaign_id] : null;
    return {
      id: b.id, brand: b.name, industry: b.industry, owner_id: b.owner_id, owner: ownerName(db, b.owner_id),
      qual: q ? q.status : 'none', qualSince: q ? q.effective_at : null, qualReason: q ? q.reason : null,
      campaign_id: q ? q.campaign_id : null, campaign: qc ? qc.name : '–', group: qc ? qc.group : null,
      hasOpp: oppBrands.has(b.id), contacted: !!touched[b.id], replied: replied.has(b.id), positive: positive.has(b.id), met: met.has(b.id),
      qualDays: q ? Math.floor(daysBetween(q.effective_at, cut)) : null,
    };
  });
  let target = db.targets[0];
  for (const t of db.targets) if (t.effective_at <= cut) target = t;
  const eventStart = db.event.starts_at.slice(0, 10), eventEnd = db.event.ends_at.slice(0, 10);
  return { asOf, cut, opps, brands, inter, campaigns, campById, target, daysToEvent: Math.round(daysBetween(asOf, eventStart)), eventStart, eventEnd, eventOver: asOf > eventEnd };
}

// ---------- metrics ----------
export function metrics(db, st, snap) {
  const { opps, brands, inter, campaigns } = snap;
  const th = st.plan.thresholds;
  const signed = opps.filter((o) => o.stage === 'partner_confirmed');
  const open = opps.filter((o) => o.isOpen);
  const signedValue = sum(signed, (o) => o.confirmed);
  const cashType = signed.filter((o) => o.support_type === 'cash');
  const cashTypeValue = sum(cashType, (o) => o.confirmed);
  const inKind = signed.filter((o) => o.support_type !== 'cash');
  const inKindValue = signedValue - cashTypeValue;
  const cashShare = signedValue > 0 ? cashTypeValue / signedValue : 0.89;
  const expectedCash = cashTypeValue * st.plan.collectionRate;
  const receipts = sum(signed, (o) => Math.min(o.received || 0, o.confirmed));

  const groupStats = (rows) => {
    const s = rows.filter((o) => o.stage === 'partner_confirmed'), l = rows.filter((o) => o.stage === 'lost'), w = rows.filter((o) => o.stage === 'withdrawn');
    const closed = s.length + l.length + w.length;
    const op = rows.filter((o) => o.isOpen);
    return {
      opps: rows.length, signed: s.length, lost: l.length, withdrawn: w.length, closed, open: op.length,
      signedValue: sum(s, (o) => o.confirmed), openValue: sum(op, (o) => o.proposed), lostValue: sum(l, (o) => o.proposed),
      winRate: closed ? s.length / closed : null, winRateSmoothed: (s.length + 1) / (closed + 2),
      avgDeal: s.length ? sum(s, (o) => o.confirmed) / s.length : null,
      reachedProposal: rows.filter((o) => o.reached >= 2).length, reachedNegotiating: rows.filter((o) => o.reached >= 3).length,
      everConfirmed: rows.filter((o) => o.everConfirmed).length, stalled: op.filter((o) => o.stalled).length,
      stalledValue: sum(op.filter((o) => o.stalled), (o) => o.proposed),
    };
  };
  const byGroup = { warm: groupStats(opps.filter((o) => o.group === 'warm')), cold: groupStats(opps.filter((o) => o.group === 'cold')) };

  const rootTouchesAll = inter.filter((i) => !i.origin_id).length;
  const byCampaign = campaigns.map((c) => {
    const ci = inter.filter((i) => i.campaign_id === c.id);
    const bset = (f) => new Set(ci.filter(f).map((i) => i.brand_id)).size;
    const co = opps.filter((o) => o.campaign_id === c.id);
    const cb = brands.filter((b) => b.campaign_id === c.id);
    const qualified = cb.filter((b) => b.qual === 'qualified');
    const qualifiedNoOpp = qualified.filter((b) => !b.hasOpp && b.qualDays >= th.qualifiedNoOppDays);
    const g = groupStats(co);
    const roots = ci.filter((i) => !i.origin_id);
    const oppOnUnqualified = co.filter((o) => { const b = brands.find((x) => x.id === o.brand_id); return b && b.qual !== 'qualified'; }).length;
    const firstTouch = roots.length ? roots[0].occurred_at : null;
    const weeks = firstTouch ? Math.max(1, daysBetween(firstTouch, snap.cut) / 7) : 1;
    const r = {
      ...c, ...g, interactions: ci.length, rootTouches: roots.length, sends: ci.filter((i) => i.event_type === 'outreach_sent').length,
      touchShare: rootTouchesAll ? roots.length / rootTouchesAll : 0,
      brandsTouched: bset(() => true), brandsReplied: bset((i) => i.event_type === 'replied'), brandsPositive: bset((i) => i.event_type === 'replied' && i.outcome === 'positive'),
      brandsMet: bset((i) => i.event_type === 'meeting_held'), optOuts: ci.filter((i) => i.event_type === 'opt_out').length,
      qualified: qualified.length, qualifiedNoOpp: qualifiedNoOpp.length, qualifiedNoOppBrands: qualifiedNoOpp, oppOnUnqualified,
      touchesPerWeek: roots.length / weeks,
    };
    r.replyRate = r.brandsTouched ? r.brandsReplied / r.brandsTouched : null;
    r.meetingRate = r.brandsTouched ? r.brandsMet / r.brandsTouched : null;
    r.signedShare = signedValue ? r.signedValue / signedValue : 0;
    // verdict: explicit, rule-based, evidence attached
    let verdict = 'Watch', why = 'Not enough closed deals to judge.';
    if (c.status === 'Stopped' || c.status === 'Paused') { verdict = c.status; why = `Marked ${c.status.toLowerCase()} by the team.`; }
    else if (r.signed >= 5 && r.winRate >= 0.7) { verdict = r.qualifiedNoOpp >= 3 ? 'Scale + fix leak' : 'Scale'; why = `${r.signed} of ${r.closed} closed deals won (${pct(r.winRate)})` + (r.qualifiedNoOpp >= 3 ? `; ${r.qualifiedNoOpp} qualified brands still have no opportunity.` : '.'); }
    else if (r.rootTouches >= th.killMinTouches && (r.signed / Math.max(1, r.brandsTouched)) < th.killWinRate) { verdict = 'Stop'; why = `${r.rootTouches} touches to ${r.brandsTouched} brands, ${r.signed} confirmed (${pct(r.signed / Math.max(1, r.brandsTouched), 1)} < ${pct(th.killWinRate)} kill line).`; }
    else if (r.rootTouches >= 20 && r.signed === 0) { verdict = 'Change'; why = `${r.brandsMet} of ${r.brandsTouched} brands took a meeting but none confirmed; narrow the list or change the offer.`; }
    r.verdict = verdict; r.why = why;
    return r;
  });

  const byOwner = Object.keys(db.owners).map((id) => {
    const mine = opps.filter((o) => o.owner_id === id);
    const g = groupStats(mine);
    const tasks = st.tasks.filter((t) => t.owner_id === id);
    return { id, name: db.owners[id], ...g, interactions: inter.filter((i) => i.owner_id === id).length, brandsOwned: brands.filter((b) => b.owner_id === id).length,
      campaigns: campaigns.filter((c) => c.owner_id === id).map((c) => c.name),
      openTasks: tasks.filter((t) => t.status !== 'Done').length, overdueTasks: tasks.filter((t) => t.status !== 'Done' && t.due && t.due < snap.asOf).length };
  });
  const industries = [...new Set(opps.map((o) => o.industry))].sort();
  const byIndustry = industries.map((ind) => ({ industry: ind, ...groupStats(opps.filter((o) => o.industry === ind)), brands: brands.filter((b) => b.industry === ind).length }));

  // funnel (brand level until qualification, opportunity level after)
  // funnel: brand level until qualification (each brand attributed to its qualification source campaign), opportunity level after
  const funnel = (campIds) => {
    const set = campIds ? new Set(campIds) : null;
    const fb = set ? brands.filter((x) => set.has(x.campaign_id)) : brands;
    const fo = set ? opps.filter((o) => set.has(o.campaign_id)) : opps;
    const steps = [
      ['identified', 'Brands identified', 'brand', (g) => fb.filter((x) => !g || x.group === g).length],
      ['contacted', 'Contacted', 'brand', (g) => fb.filter((x) => x.contacted && (!g || x.group === g)).length],
      ['replied', 'Replied', 'brand', (g) => fb.filter((x) => x.replied && (!g || x.group === g)).length],
      ['met', 'Meeting held', 'brand', (g) => fb.filter((x) => x.met && (!g || x.group === g)).length],
      ['qualified', 'Qualified', 'brand', (g) => fb.filter((x) => x.qual === 'qualified' && (!g || x.group === g)).length],
      ['opp', 'Opportunity opened', 'opportunity', (g) => fo.filter((o) => !g || o.group === g).length],
      ['proposal', 'Proposal sent', 'opportunity', (g) => fo.filter((o) => o.reached >= 2 && (!g || o.group === g)).length],
      ['negotiating', 'Negotiating', 'opportunity', (g) => fo.filter((o) => o.reached >= 3 && (!g || o.group === g)).length],
      ['confirmed', 'Confirmed', 'opportunity', (g) => fo.filter((o) => o.stage === 'partner_confirmed' && (!g || o.group === g)).length],
    ];
    const out = steps.map(([key, label, level, f]) => ({ key, label, level, n: f(null), warm: f('warm'), cold: f('cold') }));
    out[8].value = sum(fo.filter((o) => o.stage === 'partner_confirmed'), (o) => o.confirmed);
    return out;
  };

  // stage timing learned from history (how long deals that moved on actually took)
  const stageTiming = {};
  for (const o of opps) for (let i = 0; i < o.versions.length - 1; i++) {
    const a = o.versions[i], b = o.versions[i + 1];
    if (a.stage === b.stage || !OPEN_STAGES.includes(a.stage)) continue;
    const key = a.stage + '>' + b.stage;
    (stageTiming[key] ||= []).push(daysBetween(a.effective_at, b.effective_at));
  }
  const timing = Object.entries(stageTiming).map(([k, v]) => ({ from: k.split('>')[0], to: k.split('>')[1], n: v.length, median: median(v), max: Math.max(...v), min: Math.min(...v) }));
  const cycle = signed.map((o) => o.cycleDays).filter((x) => x != null);
  const velocity = { medianCycle: median(cycle), maxCycle: cycle.length ? Math.max(...cycle) : null, n: cycle.length };

  // alerts
  const alerts = [];
  const stalledBy = (stage) => open.filter((o) => o.stage === stage && o.stalled).sort((a, b) => b.daysInStage - a.daysInStage);
  const ownersOf = (rows) => { const m = {}; rows.forEach((o) => { m[o.owner] = (m[o.owner] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const topOwnerId = (rows) => { const m = {}; rows.forEach((o) => { m[o.owner_id] = (m[o.owner_id] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1])[0]?.[0] || null; };
  const sn = stalledBy('negotiating');
  if (sn.length) alerts.push({
    id: 'stalled-negotiating', severity: 'critical', title: `${sn.length} deal${sn.length > 1 ? 's' : ''} stuck in negotiating`, value: sum(sn, (o) => o.proposed), oppIds: sn.map((o) => o.id),
    detail: `${inr(sum(sn, (o) => o.proposed))} proposed, in stage ${sn[sn.length - 1].daysInStage}–${sn[0].daysInStage} days against a ${th.negotiating}-day limit. Owners: ${ownersOf(sn).map(([n, c]) => `${n} (${c})`).join(', ')}.`,
    owners: ownersOf(sn),
    task: { title: `Fast-track follow-up with ${sn.length} negotiating sponsor${sn.length > 1 ? 's' : ''}: 48-hour close-or-kill`, desc: `Final offer to ${sn.map((o) => o.brand).join(', ')}. Mark each deal confirmed or lost within 48 hours so the pipeline is true.`, owner_id: topOwnerId(sn), priority: 'High', dueInDays: 2, alertKey: 'stalled-negotiating', oppIds: sn.map((o) => o.id) },
  });
  const leakWarm = byCampaign.filter((c) => c.group === 'warm').flatMap((c) => c.qualifiedNoOppBrands.map((b) => ({ ...b, avgDeal: c.avgDeal })));
  if (leakWarm.length) {
    const exp = sum(leakWarm, (b) => (b.avgDeal || byGroup.warm.avgDeal || 0));
    alerts.push({
      id: 'warm-qualified-no-opp', severity: 'critical', title: `${leakWarm.length} qualified warm brand${leakWarm.length > 1 ? 's have' : ' has'} no opportunity`, value: exp, brandIds: leakWarm.map((b) => b.id),
      detail: `Meeting held and fit confirmed, but no opportunity was opened. At each channel's average deal that is ${inr(exp)} of face value in channels that win ${pct(byGroup.warm.winRate)} of closed deals.`,
      task: { title: `Open opportunities for ${leakWarm.length} qualified warm brand${leakWarm.length > 1 ? 's' : ''} and send proposals`, desc: `${leakWarm.map((b) => b.brand).join(', ')}. Qualified with a meeting held; none has an opportunity record.`, owner_id: 'T05', priority: 'High', dueInDays: 2, alertKey: 'warm-qualified-no-opp', brandIds: leakWarm.map((b) => b.id) },
    });
  }
  const sp = stalledBy('proposal_sent');
  if (sp.length) alerts.push({
    id: 'stalled-proposal', severity: 'warning', title: `${sp.length} proposal${sp.length > 1 ? 's' : ''} without a reply`, value: sum(sp, (o) => o.proposed), oppIds: sp.map((o) => o.id),
    detail: `${inr(sum(sp, (o) => o.proposed))} proposed, waiting ${sp[sp.length - 1].daysInStage}–${sp[0].daysInStage} days against a ${th.proposal_sent}-day limit. Owners: ${ownersOf(sp).map(([n, c]) => `${n} (${c})`).join(', ')}.`,
    owners: ownersOf(sp),
    task: { title: `Chase ${sp.length} unanswered proposal${sp.length > 1 ? 's' : ''} with a dated decision ask`, desc: `${sp.map((o) => o.brand).join(', ')}. One follow-up with a decision date; no reply means lost.`, owner_id: topOwnerId(sp), priority: 'Medium', dueInDays: 3, alertKey: 'stalled-proposal', oppIds: sp.map((o) => o.id) },
  });
  const early = open.filter((o) => (o.stage === 'prospecting' || o.stage === 'contacted') && o.stalled);
  if (early.length) alerts.push({
    id: 'stalled-early', severity: 'info', title: `${early.length} early-stage deal${early.length > 1 ? 's' : ''} idle`, value: sum(early, (o) => o.proposed), oppIds: early.map((o) => o.id),
    detail: `${inr(sum(early, (o) => o.proposed))} proposed in prospecting or contacted with no movement. Close them out or re-qualify.`, owners: ownersOf(early),
    task: { title: `Close out or re-qualify ${early.length} idle early-stage deals`, desc: 'No movement beyond the longest time any progressing deal took. Mark lost unless there is a live contact.', owner_id: topOwnerId(early), priority: 'Low', dueInDays: 5, alertKey: 'stalled-early', oppIds: early.map((o) => o.id) },
  });
  for (const c of byCampaign.filter((x) => x.verdict === 'Stop')) alerts.push({
    id: 'kill-' + c.id, severity: 'warning', title: `${c.name}: ${c.rootTouches} touches, ${c.signed} confirmed`, value: 0, campaignId: c.id,
    detail: `${pct(c.touchShare)} of all first touches for ${pct(c.signedShare)} of confirmed value${c.optOuts ? `, plus ${c.optOuts} do-not-contact opt-outs` : ''}. It meets the stop rule (${th.killMinTouches}+ touches, under ${pct(th.killWinRate)} brands confirmed).`,
    task: { title: `Pause ${c.name} and move its owner to warm follow-ups`, desc: `Stop rule met: ${c.rootTouches} touches, ${c.signed} confirmed. Reassign the hours to opening and closing warm opportunities.`, owner_id: c.owner_id, priority: 'High', dueInDays: 1, alertKey: 'kill-' + c.id, campaign_id: c.id },
  });
  const unq = byCampaign.reduce((a, c) => a + c.oppOnUnqualified, 0);
  if (unq >= 3) alerts.push({ id: 'opp-unqualified', severity: 'info', title: `${unq} opportunities sit on brands that are not qualified`, value: 0,
    detail: `Deal-owner time is going to brands whose latest status is engaged, dormant or unqualified: ${byCampaign.filter((c) => c.oppOnUnqualified).map((c) => `${c.name} (${c.oppOnUnqualified})`).join(', ')}.`,
    task: { title: `Review ${unq} opportunities opened on unqualified brands`, desc: 'Close the ones with no confirmed fit; keep deal-owner time for qualified brands.', owner_id: 'T01', priority: 'Low', dueInDays: 5, alertKey: 'opp-unqualified' } });
  const wd = opps.filter((o) => o.stage === 'withdrawn' && o.everConfirmed);
  if (wd.length) alerts.push({ id: 'withdrawn', severity: 'info', title: `${wd.length} confirmed deal${wd.length > 1 ? 's' : ''} later withdrew`, value: sum(wd, (o) => o.proposed), oppIds: wd.map((o) => o.id),
    detail: `${wd.map((o) => `${o.brand} (${inr(o.proposed)})`).join(', ')}. A signature without an advance is not yet revenue.`,
    task: { title: 'Collect a 50% advance within 7 days of every confirmation', desc: 'Add the advance to the confirmation checklist; release branding slots only on payment.', owner_id: 'T03', priority: 'Medium', dueInDays: 4, alertKey: 'withdrawn' } });
  if (inKind.length && inKindValue / Math.max(1, signedValue) >= 0.05) alerts.push({ id: 'in-kind', severity: 'info', title: `${inr(inKindValue)} of confirmed value is in-kind`, value: inKindValue, oppIds: inKind.map((o) => o.id),
    detail: `${inKind.length} of ${signed.length} confirmed partners (${pct(inKindValue / signedValue, 1)} of value) pay in goods or services, which does not count toward cash collected.`,
    task: { title: 'Set a cash floor for in-kind partners', desc: 'Offer in-kind only on top of a minimum cash tier.', owner_id: 'T05', priority: 'Low', dueInDays: 7, alertKey: 'in-kind' } });
  const sevRank = { critical: 0, warning: 1, info: 2 };
  alerts.sort((x, y) => sevRank[x.severity] - sevRank[y.severity] || y.value - x.value);
  for (const a of alerts) {
    const linked = st.tasks.filter((t) => t.alertKey === a.id);
    a.tasks = linked; a.covered = linked.some((t) => t.status !== 'Done');
  }
  const atRisk = sum(alerts.filter((a) => a.severity !== 'info'), (a) => a.value);
  const atRiskCovered = sum(alerts.filter((a) => a.severity !== 'info' && a.covered), (a) => a.value);

  // weighted forecast of what is still open (empirical win rate by channel group, Laplace-smoothed)
  const weightedOpen = sum(open, (o) => o.proposed * byGroup[o.group].winRateSmoothed);
  const tasksOpen = st.tasks.filter((t) => t.status !== 'Done');
  const exec = { total: st.tasks.length, open: tasksOpen.length, done: st.tasks.length - tasksOpen.length, overdue: tasksOpen.filter((t) => t.due && t.due < snap.asOf).length };

  const m = {
    asOf: snap.asOf, signedCount: signed.length, signedValue, cashTypeValue, cashTypeCount: cashType.length, inKindValue, inKindCount: inKind.length, cashShare, expectedCash, receipts,
    avgDeal: signed.length ? signedValue / signed.length : null,
    openCount: open.length, openValue: sum(open, (o) => o.proposed), weightedOpen,
    byStage: Object.fromEntries(ALL_STAGES.map((s) => [s, { n: opps.filter((o) => o.stage === s).length, value: sum(opps.filter((o) => o.stage === s), (o) => (s === 'partner_confirmed' ? o.confirmed : o.proposed)) }])),
    qualifiedCount: brands.filter((b) => b.qual === 'qualified').length,
    qualCounts: Object.fromEntries(QUAL_STATUSES.map((s) => [s, brands.filter((b) => b.qual === s).length])),
    brandsCount: brands.length, oppCount: opps.length, interactionCount: inter.length, rootTouches: rootTouchesAll,
    coldTouchShare: rootTouchesAll ? sum(byCampaign.filter((c) => c.group === 'cold'), (c) => c.rootTouches) / rootTouchesAll : 0,
    target: snap.target, byGroup, byCampaign, byOwner, byIndustry, funnel, timing, velocity, alerts, atRisk, atRiskCovered, exec,
    stalledCount: open.filter((o) => o.stalled).length, stalledValue: sum(open.filter((o) => o.stalled), (o) => o.proposed),
  };
  m.scenario = (p = st.plan.scenario) => scenario(m, st, p);
  return m;
}

// ---------- scenario model (the same arithmetic as Slide 1) ----------
export function scenario(m, st, p) {
  const warm = m.byCampaign.filter((c) => c.group === 'warm');
  const leakBrands = sum(warm, (c) => c.qualifiedNoOpp);
  const leakDeals = leakBrands * p.warmLeakConv;
  const leakValue = sum(warm, (c) => c.qualifiedNoOpp * p.warmLeakConv * (c.avgDeal || m.byGroup.warm.avgDeal || 0));
  const stalledNeg = m.byStage.negotiating;
  const avgNeg = stalledNeg.n ? stalledNeg.value / stalledNeg.n : 0;
  const stalledClosed = Math.min(p.stalledClosed, stalledNeg.n);
  const stalledValue = stalledClosed * avgNeg;
  const intro = warm.filter((c) => c.channel === 'introduction').sort((a, b) => (b.avgDeal || 0) - (a.avgDeal || 0))[0];
  const introWin = intro && intro.winRate != null ? intro.winRate : m.byGroup.warm.winRate || 0;
  const introAvg = (intro && intro.avgDeal) || m.byGroup.warm.avgDeal || 0;
  const introDeals = p.extraWarmIntros * introWin;
  const introValue = introDeals * introAvg;
  const abmValue = p.abmWins * p.abmDeal;
  const partners = m.signedCount + leakDeals + stalledClosed + introDeals + p.abmWins;
  const signed = m.signedValue + leakValue + stalledValue + introValue + abmValue;
  const cash = signed * m.cashShare * st.plan.collectionRate;
  return {
    partners, signed, cash, cashShare: m.cashShare, collectionRate: st.plan.collectionRate,
    parts: [
      { key: 'now', label: 'Confirmed today', deals: m.signedCount, value: m.signedValue },
      { key: 'leak', label: `Open opportunities for ${leakBrands} qualified warm brands at ${pct(p.warmLeakConv)}`, deals: leakDeals, value: leakValue },
      { key: 'stalled', label: `Close ${stalledClosed} of ${stalledNeg.n} negotiating deals`, deals: stalledClosed, value: stalledValue },
      { key: 'intro', label: `${p.extraWarmIntros} extra warm intros at ${pct(introWin)} win rate`, deals: introDeals, value: introValue },
      { key: 'abm', label: `${p.abmWins} ABM wins at ${inr(p.abmDeal)}`, deals: p.abmWins, value: abmValue },
    ],
    gapBase: st.plan.baseCash - cash, gapStretch: st.plan.stretchCash - cash, leakBrands, avgNeg, introWin, introAvg,
  };
}
export const PRESETS = {
  current: { warmLeakConv: 0, stalledClosed: 0, extraWarmIntros: 0, abmWins: 0, abmDeal: 200000 },
  base: { warmLeakConv: 0.8, stalledClosed: 0, extraWarmIntros: 0, abmWins: 0, abmDeal: 200000 },
  stretch: { warmLeakConv: 0.8, stalledClosed: 0, extraWarmIntros: 8, abmWins: 1.5, abmDeal: 200000 },
};

// ---------- cumulative confirmed value by day (for the pace chart) ----------
export function timeline(db, st, asOf = st.asOf) {
  const start = db.event.history_start;
  const defs = Object.fromEntries([...db.opps, ...st.newOpps].map((o) => [o.id, o]));
  const all = [...db.history, ...st.oppVersions].map((h, i) => ({ ...h, _i: i })).filter((h) => h.effective_at <= endOfDay(asOf) && defs[h.opp_id])
    .sort((a, b) => (a.effective_at < b.effective_at ? -1 : a.effective_at > b.effective_at ? 1 : a._i - b._i));
  const cur = {}; const out = []; let k = 0;
  const n = Math.round(daysBetween(start, asOf));
  for (let d = 0; d <= n; d++) {
    const day = addDays(start, d), cut = endOfDay(day);
    while (k < all.length && all[k].effective_at <= cut) { cur[all[k].opp_id] = all[k]; k++; }
    let value = 0, count = 0, cash = 0;
    for (const id in cur) if (cur[id].stage === 'partner_confirmed') { value += cur[id].confirmed; count++; if (defs[id].support_type === 'cash') cash += cur[id].confirmed; }
    out.push({ day, value, count, cash });
  }
  return out;
}

// ---------- mutations: every change is appended, never overwritten ----------
const stamp = (st) => endOfDay(st.asOf);
const logIt = (st, text) => [{ at: st.asOf, text }, ...st.log].slice(0, 200);
export function updateOpp(db, st, snap, oppId, patch) {
  const o = snap.opps.find((x) => x.id === oppId);
  if (!o) return st;
  const stage = patch.stage ?? o.stage;
  const proposed = patch.proposed != null ? Math.max(0, Math.round(+patch.proposed)) : o.proposed;
  const owner_id = patch.owner_id ?? o.owner_id;
  const v = { id: 'U' + String(st.oppVersions.length + 1).padStart(4, '0'), opp_id: oppId, stage, proposed, confirmed: stage === 'partner_confirmed' ? proposed : 0, owner_id, effective_at: stamp(st), source: 'user' };
  const changes = [];
  if (stage !== o.stage) changes.push(`stage ${STAGE_LABEL[o.stage]} → ${STAGE_LABEL[stage]}`);
  if (proposed !== o.proposed) changes.push(`value ${inr(o.proposed)} → ${inr(proposed)}`);
  if (owner_id !== o.owner_id) changes.push(`owner ${o.owner} → ${ownerName(db, owner_id)}`);
  if (!changes.length) return st;
  return { ...st, oppVersions: [...st.oppVersions, v], log: logIt(st, `${o.brand} (${oppId}): ${changes.join(', ')}`) };
}
export function addOpp(db, st, { brand_id, campaign_id, proposed, owner_id, support_type = 'cash', stage = 'prospecting' }) {
  const b = db.brandById[brand_id];
  if (!b) return st;
  const id = 'N' + String(st.newOpps.length + 1).padStart(3, '0');
  const at = stamp(st);
  const def = { id, name: `${b.name} festival partnership`, brand_id, contact_id: null, campaign_id, support_type, created_at: at, source: 'user' };
  const val = Math.max(0, Math.round(+proposed || 0));
  const v = { id: 'U' + String(st.oppVersions.length + 1).padStart(4, '0'), opp_id: id, stage, proposed: val, confirmed: stage === 'partner_confirmed' ? val : 0, owner_id, effective_at: at, source: 'user' };
  return { ...st, newOpps: [...st.newOpps, def], oppVersions: [...st.oppVersions, v], log: logIt(st, `Opened opportunity ${id} for ${b.name} at ${inr(val)}`) };
}
export function addTask(db, st, t) {
  const id = 'T-' + String(st.seq).padStart(3, '0');
  const task = { id, title: String(t.title || 'Untitled task').slice(0, 160), desc: String(t.desc || '').slice(0, 600), campaign_id: t.campaign_id || null, owner_id: t.owner_id || 'T01', priority: t.priority || 'Medium', status: t.status || 'Todo', due: t.due || addDays(st.asOf, t.dueInDays ?? 3), source: t.source || 'manual', alertKey: t.alertKey || null, oppIds: t.oppIds || null, brandIds: t.brandIds || null, created: st.asOf };
  return { ...st, seq: st.seq + 1, tasks: [task, ...st.tasks], log: logIt(st, `Task added: ${task.title} (${ownerName(db, task.owner_id)}, due ${fmtDateShort(task.due)})`) };
}
export const updateTask = (st, id, patch) => ({ ...st, tasks: st.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)), log: patch.status ? logIt(st, `Task ${id} → ${patch.status}`) : st.log });
export const removeTask = (st, id) => ({ ...st, tasks: st.tasks.filter((t) => t.id !== id) });
export function setCampaign(db, st, id, patch) {
  const isNew = st.newCampaigns.some((c) => c.id === id);
  const name = (allCampaigns(db, st).find((c) => c.id === id) || {}).name || id;
  const log = patch.status ? logIt(st, `Campaign ${name} → ${patch.status}`) : st.log;
  if (isNew) return { ...st, newCampaigns: st.newCampaigns.map((c) => (c.id === id ? { ...c, ...patch } : c)), log };
  return { ...st, campaignMeta: { ...st.campaignMeta, [id]: { ...(st.campaignMeta[id] || {}), ...patch } }, log };
}
export function addCampaign(db, st, c) {
  const id = 'UC' + String(st.newCampaigns.length + 1).padStart(2, '0');
  const camp = { id, name: String(c.name || 'New campaign').slice(0, 80), channel: c.channel || 'introduction', objective: String(c.objective || '').slice(0, 200), audience: String(c.audience || '').slice(0, 200), owner_id: c.owner_id || 'T01', planned_start_at: (c.start || st.asOf) + 'T09:00:00', planned_end_at: (c.end || addDays(st.asOf, 30)) + 'T18:00:00', created_at: stamp(st), status: 'Active', budget: +c.budget || 0 };
  return { ...st, newCampaigns: [...st.newCampaigns, camp], log: logIt(st, `Campaign added: ${camp.name}`) };
}
