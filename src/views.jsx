import { useMemo, useState } from 'react';
import { LuTriangleAlert, LuCircleAlert, LuInfo, LuPlus, LuCheck, LuX, LuPause, LuPlay, LuCircleStop, LuTrash2, LuLayoutGrid, LuTable, LuFlame, LuSnowflake, LuRotateCcw, LuPencil, LuArrowRight, LuSparkles } from 'react-icons/lu';
import * as E from './engine.js';
import { Card, Pill, Btn, Field, Sel, DataTable, Meter, FunnelChart, PaceChart, EffortChart, cx, inputCls, verdictTone, stageTone } from './ui.jsx';
const { inr, pct, fmtDate, fmtDateShort, STAGE_LABEL } = E;

const Tile = ({ label, value, unit, children, note }) => (
  <div className="bg-panel border border-line rounded-xl px-4 py-3 flex flex-col min-w-0">
    <span className="text-[11px] uppercase tracking-wider text-faint">{label}</span>
    <div className="mt-1 flex items-baseline gap-1.5"><span className="num text-[26px] font-semibold leading-tight text-ink">{value}</span>{unit && <span className="text-xs text-muted">{unit}</span>}</div>
    {children}
    {note && <p className="mt-auto pt-1 text-[11px] leading-snug text-muted">{note}</p>}
  </div>
);

// ============================== MEASURE ==============================
export function Measure({ db, st, snap, m, act }) {
  const [scope, setScope] = useState('all');
  const tl = useMemo(() => E.timeline(db, st, snap.asOf), [db, st, snap.asOf]);
  const steps = useMemo(() => m.funnel(scope === 'all' ? null : scope === 'warm' || scope === 'cold' ? snap.campaigns.filter((c) => c.group === scope).map((c) => c.id) : [scope]), [m, scope, snap]);
  const p = st.plan, T = m.target;
  const need = m.cashShare > 0 ? p.baseCash / (m.cashShare * p.collectionRate) : 0;
  const w = m.byGroup.warm, c = m.byGroup.cold;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        <Tile label="Expected cash by the festival" value={inr(m.expectedCash)} unit="modelled" note={<>{inr(m.signedValue)} confirmed, of which {inr(m.inKindValue)} is in-kind; {pct(p.collectionRate)} collection assumed. Receipts recorded: {inr(m.receipts)}.</>}>
          <Meter value={m.expectedCash} marks={[{ v: p.baseCash, label: `Base ${inr(p.baseCash)}` }, { v: p.stretchCash, label: `Stretch ${inr(p.stretchCash)}` }]} />
        </Tile>
        <Tile label="Confirmed partners" value={m.signedCount} unit={`of ${T.confirmed_partnerships_goal} goal`} note={<>{T.target_version}. Plan: {p.basePartners} base, {p.stretchPartners} stretch.</>}>
          <Meter value={m.signedCount} tone={m.signedCount >= T.confirmed_partnerships_goal ? 'good' : 'accent'} marks={[{ v: T.confirmed_partnerships_goal, label: `Goal ${T.confirmed_partnerships_goal}` }, { v: p.basePartners, label: `Base ${p.basePartners}` }]} />
        </Tile>
        <Tile label="Qualified brands" value={m.qualifiedCount} unit={`of ${T.qualified_brands_goal} goal`} note={<>{m.qualifiedCount >= T.qualified_brands_goal ? 'Goal met.' : `${T.qualified_brands_goal - m.qualifiedCount} short.`} {snap.brands.filter((b) => b.qual === 'qualified' && !b.hasOpp).length} qualified brands have no opportunity.</>}>
          <Meter value={m.qualifiedCount} tone={m.qualifiedCount >= T.qualified_brands_goal ? 'good' : 'accent'} marks={[{ v: T.qualified_brands_goal, label: `Goal ${T.qualified_brands_goal}` }]} />
        </Tile>
        <Tile label="Win rate on closed deals" value={pct(w.winRate)} unit="warm" note={<>Cold channels took {pct(m.coldTouchShare)} of first touches.</>}>
          <div className="mt-2 flex flex-col gap-1 text-xs text-muted">
            <p><LuFlame className="inline text-warm mr-1" aria-hidden />Warm <b className="num text-ink">{w.signed}/{w.closed}</b> won · {inr(w.signedValue)}</p>
            <p><LuSnowflake className="inline text-cold mr-1" aria-hidden />Cold <b className="num text-ink">{c.signed}/{c.closed}</b> won · {c.open} still open</p>
          </div>
        </Tile>
        <Tile label="Pipeline velocity" value={m.velocity.medianCycle != null ? m.velocity.medianCycle.toFixed(1) : '–'} unit="days to confirm (median)" note={<>Weighted by historical win rate the open pipeline is worth {inr(m.weightedOpen)}.</>}>
          <div className="mt-2 flex flex-col gap-1 text-xs text-muted">
            <span>Open pipeline: <b className="num text-ink">{m.openCount}</b> deals · <b className="num text-ink">{inr(m.openValue)}</b></span>
            <span className={m.stalledCount ? 'text-crit' : ''}>Past stage limit: <b className="num">{m.stalledCount}</b> · {inr(m.stalledValue)}</span>
          </div>
        </Tile>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card title="Funnel: where brands drop out" sub="Each bar shows how many reach the step; the percentage is conversion from the step above. Hover or focus a row for the split."
          right={<Sel id="funnel-scope" aria-label="Funnel scope" className="w-auto!" value={scope} onChange={setScope} options={[['all', 'All campaigns'], ['warm', 'Warm channels'], ['cold', 'Cold channels'], ...snap.campaigns.map((x) => [x.id, x.name])]} />}>
          <FunnelChart steps={steps} />
        </Card>
        <Card title="Confirmed value over time" sub={`Cumulative confirmed partnership value from ${fmtDate(db.event.history_start)} to the snapshot date.`}>
          <PaceChart data={tl} need={need} markers={[{ day: '2025-03-15', label: 'Goal revised to 28' }, { day: snap.eventStart, label: 'Festival', dy: 12 }]} />
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4">
        <Card title="Effort against outcome" sub="Where the team's first touches went, against where confirmed value came from.">
          <EffortChart rows={m.byCampaign} />
        </Card>
        <Card title="Campaign KPIs" sub="Brand counts are brands the campaign touched. Win rate is confirmed ÷ closed. Budget is a plan assumption; the dataset has no spend." pad={false}>
          <DataTable dense cols={[
            { label: 'Campaign', render: (r) => <span className="flex items-center gap-1.5 font-medium"><span className="h-2 w-2 rounded-sm shrink-0" style={{ background: `var(--${r.group})` }} />{r.name}</span> },
            { label: 'Touches', num: true, render: (r) => r.rootTouches },
            { label: 'Brands', num: true, render: (r) => r.brandsTouched },
            { label: 'Met', num: true, render: (r) => `${r.brandsMet} · ${pct(r.meetingRate)}` },
            { label: 'Qualified', num: true, render: (r) => r.qualified },
            { label: 'Opps', num: true, render: (r) => r.opps },
            { label: 'Won/closed', num: true, render: (r) => `${r.signed}/${r.closed}` },
            { label: 'Win rate', num: true, render: (r) => (r.closed ? pct(r.winRate) : '–') },
            { label: 'Confirmed', num: true, render: (r) => inr(r.signedValue) },
            { label: 'Avg deal', num: true, render: (r) => inr(r.avgDeal) },
            { label: 'Budget', num: true, render: (r) => (r.budget ? inr(r.budget) : '–') },
            { label: 'Verdict', render: (r) => <Pill tone={verdictTone(r.verdict)}>{r.verdict}</Pill> },
          ]} rows={m.byCampaign.map((r) => ({ ...r, key: r.id }))} />
          <div className="px-4 py-2.5 border-t border-line flex justify-end"><Btn size="sm" onClick={() => act.go('decide')}>See scale, change, stop reasoning <LuArrowRight aria-hidden /></Btn></div>
        </Card>
      </div>
    </div>
  );
}

// ============================== DIAGNOSE ==============================
const SEV = { critical: { tone: 'crit', icon: LuTriangleAlert, bar: 'var(--status-crit)' }, warning: { tone: 'warn', icon: LuCircleAlert, bar: 'var(--status-warn)' }, info: { tone: 'neutral', icon: LuInfo, bar: 'var(--faint)' } };

export function AlertRow({ a, db, act }) {
  const S = SEV[a.severity], Icon = S.icon;
  const [confirmOpen, setConfirmOpen] = useState(false);
  const live = a.tasks.find((t) => t.status !== 'Done');
  return (
    <div className="bg-panel border border-line rounded-xl overflow-hidden flex">
      <div className="w-1.5 shrink-0" style={{ background: S.bar }} />
      <div className="flex-1 min-w-0 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Icon className={cx('shrink-0', a.severity === 'critical' ? 'text-crit' : a.severity === 'warning' ? 'text-warn' : 'text-faint')} aria-hidden />
          <h3 className="font-semibold text-sm">{a.title}</h3>
          <Pill tone={S.tone}>{a.severity}</Pill>
          {a.value > 0 && <span className="num text-sm font-semibold">{inr(a.value)}</span>}
        </div>
        <p className="mt-1 text-[13px] text-muted max-w-[90ch]">{a.detail}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {live ? <Pill tone="good"><LuCheck aria-hidden /> Tracked as {live.id} · {E.ownerName(db, live.owner_id)} · due {fmtDateShort(live.due)}</Pill>
            : <Btn size="sm" kind="soft" onClick={() => act.addTask({ ...a.task, source: 'alert' })}><LuPlus aria-hidden /> Create task for {E.ownerName(db, a.task.owner_id).split(' ')[0]}</Btn>}
          {a.tasks.length > 0 && !live && <Pill tone="warn">Task done, issue still in the data</Pill>}
          {a.id === 'warm-qualified-no-opp' && (confirmOpen
            ? <span className="inline-flex items-center gap-2 text-xs text-muted">Create {a.brandIds.length} opportunities at each channel's average deal?<Btn size="sm" kind="primary" onClick={() => { act.openOpps(a.brandIds); setConfirmOpen(false); }}>Confirm</Btn><Btn size="sm" onClick={() => setConfirmOpen(false)}>Cancel</Btn></span>
            : <Btn size="sm" onClick={() => setConfirmOpen(true)}>Open {a.brandIds.length} opportunities now</Btn>)}
          {a.campaignId && <Btn size="sm" onClick={() => act.setCampaign(a.campaignId, { status: 'Paused' })}><LuPause aria-hidden /> Pause campaign</Btn>}
        </div>
      </div>
    </div>
  );
}

export function DealEditor({ o, db, st, act, onClose }) {
  const [stage, setStage] = useState(o.stage), [val, setVal] = useState(String(o.proposed)), [owner, setOwner] = useState(o.owner_id), [rec, setRec] = useState(String(o.received || ''));
  const dirty = stage !== o.stage || +val !== o.proposed || owner !== o.owner_id || (+rec || 0) !== (o.received || 0);
  const past = st.asOf < db.event.history_end;
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/40" onClick={onClose} role="dialog" aria-modal="true" aria-label={`Edit ${o.brand}`}>
      <div className="h-full w-full max-w-md overflow-y-auto bg-panel border-l border-line p-5 flex flex-col gap-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div><h2 className="text-base font-semibold">{o.brand}</h2><p className="text-xs text-muted">{o.id} · {o.industry} · {o.campaign} · {o.support_type.replace('_', '-')}</p></div>
          <Btn size="sm" onClick={onClose} aria-label="Close"><LuX aria-hidden /></Btn>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Stage"><Sel id="deal-stage" value={stage} onChange={setStage} options={E.ALL_STAGES.map((s) => [s, STAGE_LABEL[s]])} /></Field>
          <Field label="Value (₹)"><input id="deal-value" className={cx(inputCls, 'num')} inputMode="numeric" value={val} onChange={(e) => setVal(e.target.value.replace(/[^\d]/g, ''))} /></Field>
          <Field label="Deal owner"><Sel id="deal-owner" value={owner} onChange={setOwner} options={Object.entries(db.owners)} /></Field>
          <Field label="Cash received (₹)"><input id="deal-received" className={cx(inputCls, 'num')} inputMode="numeric" placeholder={stage === 'partner_confirmed' ? '0' : 'confirmed deals only'} disabled={stage !== 'partner_confirmed'} value={rec} onChange={(e) => setRec(e.target.value.replace(/[^\d]/g, ''))} /></Field>
        </div>
        <p className="text-xs text-muted">Saving appends a new version dated {fmtDate(st.asOf)}. Nothing is overwritten, so earlier snapshots stay as they were.{past && ' The dataset has later versions for some deals; those still apply after their own dates.'}</p>
        <div className="flex gap-2">
          <Btn kind="primary" disabled={!dirty} onClick={() => { act.updateOpp(o.id, { stage, proposed: +val, owner_id: owner }, stage === 'partner_confirmed' ? +rec || 0 : 0); onClose(); }}>Save change</Btn>
          <Btn onClick={onClose}>Cancel</Btn>
        </div>
        <div>
          <h3 className="text-[11px] uppercase tracking-wider text-faint mb-1.5">Version history</h3>
          <ol className="flex flex-col gap-1">
            {o.versions.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-2 text-xs border-t border-line pt-1">
                <span><Pill tone={stageTone(v.stage)}>{STAGE_LABEL[v.stage]}</Pill> <span className="num ml-1">{inr(v.proposed)}</span> · {E.ownerName(db, v.owner_id)}</span>
                <span className="text-muted whitespace-nowrap">{fmtDateShort(v.effective_at)}{v.source === 'user' && ' · edited here'}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

export function Diagnose({ db, st, snap, m, act }) {
  const [stage, setStage] = useState('open'), [owner, setOwner] = useState('all'), [camp, setCamp] = useState('all'), [edit, setEdit] = useState(null);
  const rows = snap.opps.filter((o) => (stage === 'all' || (stage === 'open' ? o.isOpen : stage === 'stalled' ? o.stalled : o.stage === stage)) && (owner === 'all' || o.owner_id === owner) && (camp === 'all' || o.campaign_id === camp))
    .sort((a, b) => (a.isOpen === b.isOpen ? (b.isOpen ? b.daysInStage - a.daysInStage : (b.confirmed || b.proposed) - (a.confirmed || a.proposed)) : a.isOpen ? -1 : 1));
  const editing = edit && snap.opps.find((o) => o.id === edit);
  const th = st.plan.thresholds;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[13px] text-muted max-w-[80ch]">Rules run on every change. A deal is past its limit when it has sat in a stage longer than any deal that moved on: prospecting {th.prospecting}d, contacted {th.contacted}d, proposal {th.proposal_sent}d, negotiating {th.negotiating}d.</p>
        <span className="text-xs text-muted">At-risk value with an owner and a task: <b className="num text-ink">{inr(m.atRiskCovered)}</b> of <b className="num text-ink">{inr(m.atRisk)}</b></span>
      </div>
      <div className="flex flex-col gap-2.5">
        {m.alerts.length === 0 && <Card><p className="py-3 text-muted">No rule is breached at this snapshot.</p></Card>}
        {m.alerts.map((a) => <AlertRow key={a.id} a={a} db={db} act={act} />)}
      </div>
      <Card title="Who holds the pipeline" sub="Deal owners carry opportunities; interactions logged shows who works the top of the funnel." pad={false}>
        <DataTable dense cols={[
          { label: 'Owner', render: (r) => <span className="font-medium">{r.name}</span> },
          { label: 'Open deals', num: true, render: (r) => r.open },
          { label: 'Past limit', num: true, render: (r) => <span className={r.stalled ? 'text-crit' : ''}>{r.stalled} · {inr(r.stalledValue)}</span> },
          { label: 'Confirmed', num: true, render: (r) => `${r.signed} · ${inr(r.signedValue)}` },
          { label: 'Lost', num: true, render: (r) => r.lost + r.withdrawn },
          { label: 'Interactions logged', num: true, render: (r) => r.interactions },
          { label: 'Campaigns owned', wrap: true, render: (r) => <span className="text-muted whitespace-normal">{r.campaigns.join(', ') || '–'}</span> },
          { label: 'Open tasks', num: true, render: (r) => r.openTasks + (r.overdueTasks ? ` (${r.overdueTasks} overdue)` : '') },
        ]} rows={m.byOwner.map((r) => ({ ...r, key: r.id }))} />
      </Card>
      <Card title="Deals" sub="Select a row to change its stage, value or owner, or to record cash received. Every figure on every view recalculates."
        right={<div className="flex flex-wrap gap-2">
          <Sel id="deal-f-stage" aria-label="Filter by stage" className="w-auto!" value={stage} onChange={setStage} options={[['open', 'Open deals'], ['stalled', 'Past stage limit'], ['all', 'All stages'], ...E.ALL_STAGES.map((s) => [s, STAGE_LABEL[s]])]} />
          <Sel id="deal-f-owner" aria-label="Filter by owner" className="w-auto!" value={owner} onChange={setOwner} options={[['all', 'All owners'], ...Object.entries(db.owners)]} />
          <Sel id="deal-f-camp" aria-label="Filter by campaign" className="w-auto!" value={camp} onChange={setCamp} options={[['all', 'All campaigns'], ...snap.campaigns.map((c) => [c.id, c.name])]} />
        </div>} pad={false}>
        <DataTable dense onRow={(r) => setEdit(r.id)} cols={[
          { label: 'Brand', render: (r) => <span className="font-medium">{r.brand}{r.edited && <span className="ml-1 text-accent" title="Edited in this workspace">●</span>}</span> },
          { label: 'Stage', render: (r) => <Pill tone={stageTone(r.stage)}>{STAGE_LABEL[r.stage]}</Pill> },
          { label: 'Value', num: true, render: (r) => inr(r.stage === 'partner_confirmed' ? r.confirmed : r.proposed) },
          { label: 'Days in stage', num: true, render: (r) => (r.isOpen ? <span className={r.stalled ? 'text-crit font-semibold' : ''}>{r.daysInStage}{r.stalled && ' ▲'}</span> : '–') },
          { label: 'Owner', render: (r) => r.owner },
          { label: 'Source', render: (r) => <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: `var(--${r.group})` }} />{r.campaign}</span> },
          { label: 'Industry', render: (r) => <span className="text-muted">{r.industry}</span> },
          { label: 'Type', render: (r) => (r.support_type === 'cash' ? 'cash' : <Pill tone="warn">in-kind</Pill>) },
          { label: '', render: () => <LuPencil className="text-faint" aria-label="Edit" /> },
        ]} rows={rows.map((r) => ({ ...r, key: r.id }))} empty="No deals match these filters." />
        <div className="px-4 py-2 border-t border-line text-xs text-muted">{rows.length} of {snap.opps.length} opportunities · {inr(rows.reduce((a, o) => a + (o.stage === 'partner_confirmed' ? o.confirmed : o.proposed), 0))}</div>
      </Card>
      {editing && <DealEditor o={editing} db={db} st={st} act={act} onClose={() => setEdit(null)} />}
    </div>
  );
}

// ============================== DECIDE ==============================
const Slider = ({ id, label, value, min, max, step, onChange, show }) => (
  <Field label={<span className="flex justify-between gap-2"><span>{label}</span><b className="num text-ink">{show}</b></span>}>
    <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className="w-full cursor-pointer" />
  </Field>
);

export function Decide({ db, st, snap, m, act }) {
  const p = st.plan.scenario, s = m.scenario(p);
  const setP = (patch) => act.setPlan({ scenario: { ...p, ...patch } });
  const bets = [...st.bets].map((b) => ({ ...b, score: E.rice(b) })).sort((a, b) => b.score - a.score);
  const setBet = (id, k, v) => act.setBets(st.bets.map((b) => (b.id === id ? { ...b, [k]: v } : b)));
  const gap = (g) => (g > 0 ? <Pill tone="warn">{inr(g)} short</Pill> : <Pill tone="good">{inr(-g)} above</Pill>);
  return (
    <div className="flex flex-col gap-4">
      <Card title="Scale, change or stop" sub={`Each campaign is judged by the same written rules: scale at 5+ wins and a 70%+ win rate; stop at ${st.plan.thresholds.killMinTouches}+ touches with under ${pct(st.plan.thresholds.killWinRate)} of brands confirmed; change when 20+ touches bring meetings but no confirmation.`}>
        <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3">
          {m.byCampaign.map((c) => (
            <div key={c.id} className="rounded-lg border border-line bg-panel2 p-3 flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2"><h4 className="font-semibold text-[13px] flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm shrink-0" style={{ background: `var(--${c.group})` }} />{c.name}</h4><Pill tone={verdictTone(c.verdict)}>{c.verdict}</Pill></div>
              <p className="text-xs text-muted">{c.why}</p>
              <dl className="grid grid-cols-3 gap-2 text-xs">
                <div><dt className="text-faint">Touches</dt><dd className="num text-ink">{c.rootTouches} · {pct(c.touchShare)}</dd></div>
                <div><dt className="text-faint">Won/closed</dt><dd className="num text-ink">{c.signed}/{c.closed}</dd></div>
                <div><dt className="text-faint">Confirmed</dt><dd className="num text-ink">{inr(c.signedValue)}</dd></div>
              </dl>
              <div className="mt-auto flex flex-wrap gap-2 pt-1">
                {c.status === 'Active'
                  ? <><Btn size="sm" onClick={() => act.setCampaign(c.id, { status: 'Paused' })}><LuPause aria-hidden /> Pause</Btn><Btn size="sm" kind="danger" onClick={() => act.setCampaign(c.id, { status: 'Stopped' })}><LuCircleStop aria-hidden /> Stop</Btn></>
                  : <Btn size="sm" onClick={() => act.setCampaign(c.id, { status: 'Active' })}><LuPlay aria-hidden /> Resume</Btn>}
                <span className="text-[11px] text-muted self-center">{E.ownerName(db, c.owner_id)} · {c.touchesPerWeek.toFixed(1)} touches/week</span>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Scenario planner" sub="The same arithmetic as the strategy deck, running on the live snapshot. Projections are modelled; move a lever and the totals follow."
        right={<div className="flex flex-wrap gap-2">{[['current', 'Today'], ['base', 'Base plan'], ['stretch', 'Stretch plan']].map(([k, l]) => <Btn key={k} size="sm" kind={JSON.stringify(E.PRESETS[k]) === JSON.stringify(p) ? 'soft' : 'ghost'} onClick={() => setP(E.PRESETS[k])}>{l}</Btn>)}</div>}>
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-5">
          <div className="flex flex-col gap-3">
            <Slider id="sc-leak" label={`Qualified warm brands without an opportunity (${s.leakBrands}) that confirm`} value={Math.round(p.warmLeakConv * 100)} min={0} max={100} step={5} onChange={(v) => setP({ warmLeakConv: v / 100 })} show={pct(p.warmLeakConv)} />
            <Slider id="sc-neg" label={`Negotiating deals closed (of ${m.byStage.negotiating.n}, avg ${inr(s.avgNeg)})`} value={Math.min(p.stalledClosed, m.byStage.negotiating.n)} min={0} max={Math.max(1, m.byStage.negotiating.n)} step={1} onChange={(v) => setP({ stalledClosed: v })} show={Math.min(p.stalledClosed, m.byStage.negotiating.n)} />
            <Slider id="sc-intro" label={`Extra warm introductions (win ${pct(s.introWin)}, avg ${inr(s.introAvg)})`} value={p.extraWarmIntros} min={0} max={20} step={1} onChange={(v) => setP({ extraWarmIntros: v })} show={p.extraWarmIntros} />
            <Slider id="sc-abm" label={`Named-account wins at ${inr(p.abmDeal)}`} value={p.abmWins} min={0} max={5} step={0.5} onChange={(v) => setP({ abmWins: v })} show={p.abmWins} />
            <Slider id="sc-coll" label="Collection rate before the festival" value={Math.round(st.plan.collectionRate * 100)} min={50} max={100} step={1} onChange={(v) => act.setPlan({ collectionRate: v / 100 })} show={pct(st.plan.collectionRate)} />
          </div>
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-line bg-panel2 p-3"><div className="text-[11px] uppercase tracking-wider text-faint">Partners</div><div className="num text-xl font-semibold">{s.partners.toFixed(1)}</div></div>
              <div className="rounded-lg border border-line bg-panel2 p-3"><div className="text-[11px] uppercase tracking-wider text-faint">Confirmed value</div><div className="num text-xl font-semibold">{inr(s.signed)}</div></div>
              <div className="rounded-lg border border-accent bg-accentsoft p-3"><div className="text-[11px] uppercase tracking-wider text-accent">Expected cash</div><div className="num text-xl font-semibold">{inr(s.cash)}</div></div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted"><span>Base {inr(st.plan.baseCash)}: {gap(s.gapBase)}</span><span>Stretch {inr(st.plan.stretchCash)}: {gap(s.gapStretch)}</span></div>
            <table className="w-full text-xs">
              <thead><tr className="text-left text-[11px] uppercase tracking-wider text-faint"><th className="py-1 font-medium">Component</th><th className="py-1 font-medium text-right">Deals</th><th className="py-1 font-medium text-right">Confirmed value</th></tr></thead>
              <tbody>
                {s.parts.map((x) => <tr key={x.key} className={cx('border-t border-line', x.deals === 0 && 'text-faint')}><td className="py-1.5 pr-2">{x.label}</td><td className="py-1.5 text-right num">{+x.deals.toFixed(1)}</td><td className="py-1.5 text-right num">{inr(x.value)}</td></tr>)}
                <tr className="border-t border-line font-semibold"><td className="py-1.5">Total, then × {pct(s.cashShare, 1)} cash share × {pct(s.collectionRate)} collected</td><td className="py-1.5 text-right num">{s.partners.toFixed(1)}</td><td className="py-1.5 text-right num">{inr(s.signed)} → {inr(s.cash)}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </Card>

      <Card title="Five bets, ranked by RICE" sub="Score = reach × impact × confidence ÷ effort. Reach is brands in a 12-week season, impact is expected confirmed ₹k per brand reached, effort is person-weeks. Edit a cell and the ranking re-sorts. Budgets are plan assumptions."
        right={<Btn size="sm" onClick={() => act.setBets(E.DEFAULT_BETS.map((b) => ({ ...b })))}><LuRotateCcw aria-hidden /> Reset bets</Btn>} pad={false}>
        <DataTable dense cols={[
          { label: '#', num: true, render: (r) => r.rank },
          { label: 'Bet', wrap: true, render: (r) => <span className="font-medium whitespace-normal">{r.name}</span> },
          { label: 'Move', render: (r) => <Pill tone={r.move === 'Stop' ? 'crit' : r.move === 'Pivot' ? 'warn' : 'good'}>{r.move}</Pill> },
          ...[['reach', 'Reach', 1], ['impact', 'Impact ₹k', 0.1], ['confidence', 'Confidence', 0.05], ['effort', 'Effort pw', 0.5]].map(([k, l, stp]) => ({ label: l, num: true, render: (r) => <input aria-label={`${r.name} ${l}`} id={`bet-${r.id}-${k}`} type="number" step={stp} min={0} className="w-16 rounded-md border border-line bg-panel px-1.5 py-0.5 text-right num text-[13px]" value={r[k]} onChange={(e) => setBet(r.id, k, Math.max(0, +e.target.value || 0))} /> })),
          { label: 'RICE', num: true, render: (r) => <b>{r.score.toFixed(1)}</b> },
          { label: 'Budget', num: true, render: (r) => inr(r.budget) },
          { label: 'Feasibility', render: (r) => r.feasibility },
        ]} rows={bets.map((b, i) => ({ ...b, rank: i + 1, key: b.id }))} />
        <div className="px-4 py-2 border-t border-line text-xs text-muted">Total assumed budget {inr(bets.reduce((a, b) => a + b.budget, 0))}.</div>
      </Card>
    </div>
  );
}

// ============================== EXECUTE ==============================
const PRIORITY_TONE = { High: 'crit', Medium: 'warn', Low: 'neutral' };
const STATUSES = ['Todo', 'In Progress', 'Done'];

function TaskCard({ t, db, snap, act }) {
  const overdue = t.status !== 'Done' && t.due < snap.asOf;
  const linked = t.oppIds ? snap.opps.filter((o) => t.oppIds.includes(o.id)) : null;
  const leak = t.brandIds ? snap.brands.filter((b) => t.brandIds.includes(b.id) && !b.hasOpp) : null;
  return (
    <article className="rounded-lg border border-line bg-panel p-3 flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2"><h4 className="text-[13px] font-medium leading-snug">{t.title}</h4><button type="button" className="text-faint hover:text-crit cursor-pointer shrink-0" onClick={() => act.removeTask(t.id)} aria-label={`Delete ${t.id}`}><LuTrash2 aria-hidden /></button></div>
      {t.desc && <p className="text-xs text-muted line-clamp-3">{t.desc}</p>}
      <div className="flex flex-wrap items-center gap-1.5">
        <Pill tone={PRIORITY_TONE[t.priority]}>{t.priority}</Pill>
        <Pill>{E.ownerName(db, t.owner_id)}</Pill>
        <Pill tone={overdue ? 'crit' : 'neutral'}>Due {fmtDateShort(t.due)}{overdue && ' · overdue'}</Pill>
        {t.campaign_id && snap.campById[t.campaign_id] && <Pill>{snap.campById[t.campaign_id].name}</Pill>}
        {t.source === 'copilot' && <Pill tone="accent"><LuSparkles aria-hidden /> Copilot</Pill>}
      </div>
      {linked && <p className="text-[11px] text-muted">{linked.length} linked deals: {linked.filter((o) => o.isOpen).length} still open, {linked.filter((o) => o.stage === 'partner_confirmed').length} confirmed, {linked.filter((o) => o.stage === 'lost' || o.stage === 'withdrawn').length} lost.</p>}
      {leak && (leak.length ? <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted"><span>{leak.length} of {t.brandIds.length} brands still have no opportunity.</span><Btn size="sm" kind="soft" onClick={() => act.openOpps(leak.map((b) => b.id))}>Open them in the pipeline</Btn></div> : <p className="text-[11px] text-good">All {t.brandIds.length} brands now have an opportunity.</p>)}
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-line">
        <span className="text-[11px] text-faint num">{t.id}</span>
        <Sel id={`task-status-${t.id}`} aria-label={`Status of ${t.id}`} className="w-auto! py-1! text-xs!" value={t.status} onChange={(v) => act.updateTask(t.id, { status: v })} options={STATUSES} />
      </div>
    </article>
  );
}

export function Execute({ db, st, snap, m, act }) {
  const [view, setView] = useState('board'), [fo, setFo] = useState('all'), [fp, setFp] = useState('all');
  const [form, setForm] = useState(null), [cform, setCform] = useState(null);
  const blank = { title: '', desc: '', campaign_id: '', owner_id: 'T01', priority: 'Medium', status: 'Todo', due: E.addDays(st.asOf, 3) };
  const tasks = st.tasks.filter((t) => (fo === 'all' || t.owner_id === fo) && (fp === 'all' || t.priority === fp));
  const campOpts = [['', 'No campaign'], ...snap.campaigns.map((c) => [c.id, c.name])];
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tile label="Open tasks" value={m.exec.open} note={`${m.exec.done} done of ${m.exec.total}`} />
        <Tile label="Overdue" value={m.exec.overdue} note={`Against ${fmtDate(snap.asOf)}`} />
        <Tile label="At-risk value with a live task" value={inr(m.atRiskCovered)} note={`of ${inr(m.atRisk)} flagged under Diagnose`} />
        <Tile label="Campaigns running" value={snap.campaigns.filter((c) => c.status === 'Active').length} note={`${snap.campaigns.filter((c) => c.status !== 'Active').length} paused or stopped of ${snap.campaigns.length}`} />
      </div>

      <Card title="Campaigns" sub="Change an owner, status or assumed budget here; Measure and Decide pick it up at once."
        right={<Btn size="sm" kind="soft" onClick={() => setCform(cform ? null : { name: '', channel: 'introduction', owner_id: 'T01', budget: '', objective: '' })}><LuPlus aria-hidden /> Add campaign</Btn>} pad={false}>
        {cform && (
          <form className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 px-4 pb-4 items-end" onSubmit={(e) => { e.preventDefault(); if (!cform.name.trim()) return; act.addCampaign(cform); setCform(null); }}>
            <Field label="Campaign name" className="lg:col-span-2"><input id="camp-name" className={inputCls} value={cform.name} onChange={(e) => setCform({ ...cform, name: e.target.value })} placeholder="Alumni CXO intro sprint" required /></Field>
            <Field label="Channel"><Sel id="camp-channel" value={cform.channel} onChange={(v) => setCform({ ...cform, channel: v })} options={[['introduction', 'Introduction (warm)'], ['web_inbound', 'Inbound form (warm)'], ['linkedin', 'LinkedIn (cold)'], ['email', 'Email (cold)']]} /></Field>
            <Field label="Owner"><Sel id="camp-owner" value={cform.owner_id} onChange={(v) => setCform({ ...cform, owner_id: v })} options={Object.entries(db.owners)} /></Field>
            <Field label="Budget (₹, assumed)"><input id="camp-budget" className={cx(inputCls, 'num')} inputMode="numeric" value={cform.budget} onChange={(e) => setCform({ ...cform, budget: e.target.value.replace(/[^\d]/g, '') })} /></Field>
            <div className="flex gap-2"><Btn kind="primary" type="submit" onClick={(e) => { e.preventDefault(); if (!cform.name.trim()) return; act.addCampaign(cform); setCform(null); }}>Add</Btn><Btn onClick={() => setCform(null)}>Cancel</Btn></div>
          </form>
        )}
        <DataTable dense cols={[
          { label: 'Campaign', render: (r) => <span className="flex items-center gap-1.5 font-medium"><span className="h-2 w-2 rounded-sm shrink-0" style={{ background: `var(--${r.group})` }} />{r.name}{r.source === 'user' && <Pill tone="accent">new</Pill>}</span> },
          { label: 'Channel', render: (r) => <span className="text-muted">{r.channel.replace('_', ' ')}</span> },
          { label: 'Owner', render: (r) => <Sel id={`camp-owner-${r.id}`} aria-label={`Owner of ${r.name}`} className="w-auto! py-1! text-xs!" value={r.owner_id} onChange={(v) => act.setCampaign(r.id, { owner_id: v })} options={Object.entries(db.owners)} /> },
          { label: 'Status', render: (r) => <Sel id={`camp-status-${r.id}`} aria-label={`Status of ${r.name}`} className="w-auto! py-1! text-xs!" value={r.status} onChange={(v) => act.setCampaign(r.id, { status: v })} options={['Active', 'Paused', 'Stopped']} /> },
          { label: 'Budget ₹', num: true, render: (r) => <input aria-label={`Budget of ${r.name}`} id={`camp-budget-${r.id}`} className="w-24 rounded-md border border-line bg-panel px-1.5 py-0.5 text-right num text-[13px]" inputMode="numeric" value={r.budget || ''} placeholder="0" onChange={(e) => act.setCampaign(r.id, { budget: +e.target.value.replace(/[^\d]/g, '') || 0 })} /> },
          { label: 'Planned', render: (r) => <span className="text-muted">{fmtDateShort(r.planned_start_at)} – {fmtDateShort(r.planned_end_at)}</span> },
          { label: 'Touches', num: true, render: (r) => r.rootTouches },
          { label: 'Open', num: true, render: (r) => `${r.open} · ${inr(r.openValue)}` },
          { label: 'Confirmed', num: true, render: (r) => `${r.signed} · ${inr(r.signedValue)}` },
          { label: 'Open tasks', num: true, render: (r) => st.tasks.filter((t) => t.campaign_id === r.id && t.status !== 'Done').length },
          { label: 'Verdict', render: (r) => <Pill tone={verdictTone(r.verdict)}>{r.verdict}</Pill> },
        ]} rows={m.byCampaign.map((r) => ({ ...r, key: r.id }))} />
      </Card>

      <Card title="Tasks" sub="Tasks created from an alert or by the copilot stay linked to the deals or brands they are about, and show their live state."
        right={<div className="flex flex-wrap items-center gap-2">
          <Sel id="task-f-owner" aria-label="Filter tasks by owner" className="w-auto!" value={fo} onChange={setFo} options={[['all', 'All owners'], ...Object.entries(db.owners)]} />
          <Sel id="task-f-priority" aria-label="Filter tasks by priority" className="w-auto!" value={fp} onChange={setFp} options={[['all', 'All priorities'], 'High', 'Medium', 'Low']} />
          <div className="inline-flex rounded-lg border border-line overflow-hidden"><button type="button" aria-pressed={view === 'board'} className={cx('px-2 py-1.5 cursor-pointer', view === 'board' ? 'bg-accentsoft text-accent' : 'bg-panel text-muted')} onClick={() => setView('board')} aria-label="Board view"><LuLayoutGrid aria-hidden /></button><button type="button" aria-pressed={view === 'table'} className={cx('px-2 py-1.5 cursor-pointer', view === 'table' ? 'bg-accentsoft text-accent' : 'bg-panel text-muted')} onClick={() => setView('table')} aria-label="Table view"><LuTable aria-hidden /></button></div>
          <Btn size="sm" kind="primary" onClick={() => setForm(form ? null : blank)}><LuPlus aria-hidden /> Add task</Btn>
        </div>} pad={view === 'board' || !!form}>
        {form && (
          <form className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 mb-4 items-end rounded-lg border border-line bg-panel2 p-3" onSubmit={(e) => { e.preventDefault(); if (!form.title.trim()) return; act.addTask({ ...form, campaign_id: form.campaign_id || null, source: 'manual' }); setForm(null); }}>
            <Field label="Task" className="sm:col-span-2 lg:col-span-3"><input id="task-title" className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="What needs to happen" required /></Field>
            <Field label="Campaign" className="lg:col-span-3"><Sel id="task-campaign" value={form.campaign_id} onChange={(v) => setForm({ ...form, campaign_id: v })} options={campOpts} /></Field>
            <Field label="Description" className="sm:col-span-2 lg:col-span-6"><input id="task-desc" className={inputCls} value={form.desc} onChange={(e) => setForm({ ...form, desc: e.target.value })} placeholder="Detail, definition of done" /></Field>
            <Field label="Owner"><Sel id="task-owner" value={form.owner_id} onChange={(v) => setForm({ ...form, owner_id: v })} options={Object.entries(db.owners)} /></Field>
            <Field label="Priority"><Sel id="task-priority" value={form.priority} onChange={(v) => setForm({ ...form, priority: v })} options={['High', 'Medium', 'Low']} /></Field>
            <Field label="Status"><Sel id="task-status" value={form.status} onChange={(v) => setForm({ ...form, status: v })} options={STATUSES} /></Field>
            <Field label="Deadline"><input id="task-due" type="date" className={inputCls} value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} /></Field>
            <div className="flex gap-2 lg:col-span-2"><Btn kind="primary" onClick={() => { if (!form.title.trim()) return; act.addTask({ ...form, campaign_id: form.campaign_id || null, source: 'manual' }); setForm(null); }}>Save task</Btn><Btn onClick={() => setForm(null)}>Cancel</Btn></div>
          </form>
        )}
        {view === 'board' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {STATUSES.map((s) => { const col = tasks.filter((t) => t.status === s); return (
              <div key={s} className="rounded-lg bg-panel2 border border-line p-2.5 flex flex-col gap-2 min-w-0">
                <div className="flex items-center justify-between px-1"><h4 className="text-[11px] uppercase tracking-wider text-faint font-medium">{s}</h4><span className="num text-xs text-muted">{col.length}</span></div>
                {col.length === 0 && <p className="px-1 py-3 text-xs text-faint">Nothing here.</p>}
                {col.map((t) => <TaskCard key={t.id} t={t} db={db} snap={snap} act={act} />)}
              </div>); })}
          </div>
        ) : (
          <DataTable dense cols={[
            { label: 'ID', render: (r) => <span className="num text-muted">{r.id}</span> },
            { label: 'Campaign', render: (r) => <span className="text-muted">{snap.campById[r.campaign_id]?.name || '–'}</span> },
            { label: 'Task', wrap: true, render: (r) => <span className="whitespace-normal"><span className="font-medium">{r.title}</span>{r.desc && <span className="block text-xs text-muted">{r.desc}</span>}</span> },
            { label: 'Owner', render: (r) => <Sel id={`tt-owner-${r.id}`} aria-label={`Owner of ${r.id}`} className="w-auto! py-1! text-xs!" value={r.owner_id} onChange={(v) => act.updateTask(r.id, { owner_id: v })} options={Object.entries(db.owners)} /> },
            { label: 'Priority', render: (r) => <Sel id={`tt-pri-${r.id}`} aria-label={`Priority of ${r.id}`} className="w-auto! py-1! text-xs!" value={r.priority} onChange={(v) => act.updateTask(r.id, { priority: v })} options={['High', 'Medium', 'Low']} /> },
            { label: 'Status', render: (r) => <Sel id={`tt-status-${r.id}`} aria-label={`Status of ${r.id}`} className="w-auto! py-1! text-xs!" value={r.status} onChange={(v) => act.updateTask(r.id, { status: v })} options={STATUSES} /> },
            { label: 'Deadline', render: (r) => <input aria-label={`Deadline of ${r.id}`} id={`tt-due-${r.id}`} type="date" className="rounded-md border border-line bg-panel px-1.5 py-0.5 text-xs" value={r.due} onChange={(e) => act.updateTask(r.id, { due: e.target.value })} /> },
            { label: '', render: (r) => <button type="button" className="text-faint hover:text-crit cursor-pointer" onClick={() => act.removeTask(r.id)} aria-label={`Delete ${r.id}`}><LuTrash2 aria-hidden /></button> },
          ]} rows={tasks.map((t) => ({ ...t, key: t.id }))} empty="No tasks match these filters." />
        )}
      </Card>
    </div>
  );
}

// ============================== DATA ==============================
const DICT = [
  ['Brands', 'brands', 'brand_id', 'brand_name, industry, owner'],
  ['Contacts', 'sponsor contacts', 'contact_id → brand_id', 'contact_name, job_title'],
  ['Campaigns', 'sponsor campaigns', 'sponsor_campaign_id', 'channel, objective, audience, owner, planned dates'],
  ['Interactions', 'sponsor interactions', 'interaction_id → attempt, brand, contact, campaign', 'event_type, outcome, occurred_at'],
  ['Opportunities', 'partner opportunities + opportunity history', 'opportunity_id → brand, contact, campaign', 'stage, proposed and confirmed value, owner, effective_at'],
  ['Qualification', 'brand qualification history', 'history_id → brand, campaign', 'status, reason, effective_at'],
  ['Targets, event, activations', 'targets, event, sponsor activations', 'effective_at; activation_id → opportunity', 'goals by date; festival dates; attendee-campaign links'],
];

export function DataView({ db, st, m, act }) {
  const p = st.plan, th = p.thresholds;
  const [sure, setSure] = useState(false);
  const num = (id, label, value, on, opts = {}) => (
    <Field label={label}><input id={id} type="number" className={cx(inputCls, 'num')} value={value} step={opts.step || 1} min={opts.min ?? 0} max={opts.max} onChange={(e) => on(+e.target.value || 0)} /></Field>
  );
  const s = db.sourceRows, d = db.dedupDropped;
  const edits = st.oppVersions.length + st.newOpps.length;
  return (
    <div className="flex flex-col gap-4">
      <Card title="Targets, assumptions and rules" sub="These are the constraints the dashboard and the copilot work under. Change one and every view, alert and answer follows. The dataset's own goals (partners and qualified brands) come from its targets table and are not edited here.">
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
          {num('pl-base', 'Base cash target (₹)', p.baseCash, (v) => act.setPlan({ baseCash: v }), { step: 50000 })}
          {num('pl-stretch', 'Stretch cash target (₹)', p.stretchCash, (v) => act.setPlan({ stretchCash: v }), { step: 50000 })}
          {num('pl-bp', 'Base partners', p.basePartners, (v) => act.setPlan({ basePartners: v }))}
          {num('pl-sp', 'Stretch partners', p.stretchPartners, (v) => act.setPlan({ stretchPartners: v }))}
          {num('pl-coll', 'Collection rate (%)', Math.round(p.collectionRate * 100), (v) => act.setPlan({ collectionRate: Math.min(100, Math.max(0, v)) / 100 }), { max: 100 })}
          {num('th-neg', 'Negotiating limit (days)', th.negotiating, (v) => act.setPlan({ thresholds: { ...th, negotiating: v } }))}
          {num('th-prop', 'Proposal limit (days)', th.proposal_sent, (v) => act.setPlan({ thresholds: { ...th, proposal_sent: v } }))}
          {num('th-con', 'Contacted limit (days)', th.contacted, (v) => act.setPlan({ thresholds: { ...th, contacted: v } }))}
          {num('th-pro', 'Prospecting limit (days)', th.prospecting, (v) => act.setPlan({ thresholds: { ...th, prospecting: v } }))}
          {num('th-q', 'Qualified → opportunity (days)', th.qualifiedNoOppDays, (v) => act.setPlan({ thresholds: { ...th, qualifiedNoOppDays: v } }))}
          {num('th-kt', 'Stop rule: minimum touches', th.killMinTouches, (v) => act.setPlan({ thresholds: { ...th, killMinTouches: v } }))}
          {num('th-kw', 'Stop rule: brands confirmed below (%)', +(th.killWinRate * 100).toFixed(1), (v) => act.setPlan({ thresholds: { ...th, killWinRate: v / 100 } }), { step: 0.5 })}
        </div>
        <p className="mt-3 text-xs text-muted max-w-[90ch]">Stage limits default to the longest any deal in the history spent in a stage before moving on ({m.timing.filter((t) => t.to !== 'lost').map((t) => `${STAGE_LABEL[t.from].toLowerCase()} ${t.max.toFixed(0)}d`).join(', ')}); every loss from negotiating came on day {m.timing.find((t) => t.from === 'negotiating' && t.to === 'lost')?.max.toFixed(0) ?? '–'}. Cash targets, the collection rate and budgets are assumptions of the plan, not dataset facts.</p>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card title="Source data" sub="Sponsor Dataset.xlsx, loaded whole. Rows that repeat the same source ID are import retries and are dropped before any calculation." pad={false}>
          <DataTable dense cols={[{ label: 'Table', render: (r) => r[0] }, { label: 'Source rows', num: true, render: (r) => r[1] }, { label: 'Used', num: true, render: (r) => r[2] }, { label: 'Dropped', num: true, render: (r) => r[1] - r[2] || '–' }]}
            rows={[['Brands', s.brands, s.brands], ['Sponsor contacts', s.contacts, s.contacts], ['Sponsor campaigns', s.campaigns, s.campaigns], ['Sponsor interactions', s.interactions, s.interactions - d.interactions], ['Brand qualification history', s.qualification, s.qualification - d.qualification], ['Partner opportunities', s.opportunities, s.opportunities], ['Opportunity history', s.opp_history, s.opp_history - d.opp_history], ['Sponsor activations', s.activations, s.activations]]} />
          <div className="px-4 py-3 border-t border-line flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-muted">This workspace adds {st.oppVersions.length} deal version{st.oppVersions.length === 1 ? '' : 's'}, {st.newOpps.length} new opportunit{st.newOpps.length === 1 ? 'y' : 'ies'}, {st.newCampaigns.length} campaign{st.newCampaigns.length === 1 ? '' : 's'} and {st.tasks.length} tasks on top. {act.persisted ? 'Changes are saved in this browser.' : 'This browser blocks storage, so changes last until the page closes.'}</span>
            {sure ? <span className="inline-flex items-center gap-2 text-xs">Discard {edits} data edit{edits === 1 ? '' : 's'}, all tasks and settings?<Btn size="sm" kind="danger" onClick={() => { act.reset(); setSure(false); }}>Yes, restore</Btn><Btn size="sm" onClick={() => setSure(false)}>Keep</Btn></span>
              : <Btn size="sm" onClick={() => setSure(true)}><LuRotateCcw aria-hidden /> Restore original dataset</Btn>}
          </div>
        </Card>
        <Card title="Data dictionary" sub="How the assignment's tables map to what is loaded." pad={false}>
          <DataTable dense cols={[{ label: 'Entity', render: (r) => <b className="font-medium">{r[0]}</b> }, { label: 'Source sheet', wrap: true, render: (r) => <span className="whitespace-normal text-muted">{r[1]}</span> }, { label: 'Key', wrap: true, render: (r) => <span className="whitespace-normal num text-xs">{r[2]}</span> }, { label: 'Fields used', wrap: true, render: (r) => <span className="whitespace-normal text-muted">{r[3]}</span> }]} rows={DICT} />
        </Card>
      </div>

      <Card title="Change log" sub="Every change made in this workspace, newest first.">
        {st.log.length === 0 ? <p className="text-muted text-[13px]">No changes yet. Edit a deal under Diagnose, pause a campaign under Decide, or confirm a task from the copilot.</p> : (
          <ol className="flex flex-col">{st.log.slice(0, 40).map((l, i) => <li key={i} className="flex gap-3 border-t border-line first:border-0 py-1.5 text-[13px]"><span className="num text-xs text-faint whitespace-nowrap pt-0.5">{fmtDateShort(l.at)}</span><span>{l.text}</span></li>)}</ol>
        )}
      </Card>
    </div>
  );
}
