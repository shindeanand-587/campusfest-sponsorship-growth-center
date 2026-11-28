import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { LuGauge, LuStethoscope, LuScale, LuListChecks, LuDatabase, LuSparkles, LuSend, LuCalendarDays, LuX, LuCheck, LuMessageSquare, LuPlus, LuSquare, LuArrowRight } from 'react-icons/lu';
import * as E from './engine.js';
import { ask, llmBrief, llmTools, fromLLM } from './copilot.js';
import { Btn, Pill, Sel, Rich, cx, inputCls } from './ui.jsx';
import { Measure, Diagnose, Decide, Execute, DataView } from './views.jsx';
const { fmtDate, fmtDateShort, inr } = E;

const KEY = 'sponsor-growth-center/v3';
const db = E.hydrate(window.CF_DATA);
const ROUTES = [['measure', 'Measure', LuGauge], ['diagnose', 'Diagnose', LuStethoscope], ['decide', 'Decide', LuScale], ['execute', 'Execute', LuListChecks], ['data', 'Data & rules', LuDatabase]];
const PILLS = ['Diagnose revenue bottlenecks', 'Compare channel conversion rates', 'How much cash is confirmed vs target?', 'What should we do about our lagging revenue?', 'What if we close 6 of the negotiating deals?', 'What is our attendee ticket price?'];

function load() {
  try { const raw = localStorage.getItem(KEY); if (!raw) return null; const s = JSON.parse(raw); if (s && s.v === 3 && Array.isArray(s.tasks)) { const d = E.defaultState(db); return { ...d, ...s, plan: { ...d.plan, ...s.plan, thresholds: { ...d.plan.thresholds, ...(s.plan || {}).thresholds }, scenario: { ...d.plan.scenario, ...(s.plan || {}).scenario } } }; } } catch (e) { /* storage unavailable */ }
  return null;
}
function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; } }

// ---------------- copilot panel ----------------
const SCOPE_BADGE = { out_of_scope: ['warn', 'Outside my data'], insufficient: ['warn', 'Data cannot answer this'], unknown: ['neutral', 'Not understood, no guess made'], action: ['accent', 'Needs your confirmation'] };

function TaskConfirm({ task, st, onConfirm, onCancel }) {
  const [t, setT] = useState({ ...task, due: task.due || E.addDays(st.asOf, task.dueInDays ?? 3) });
  return (
    <div className="mt-1.5 rounded-lg border border-accent bg-panel p-2.5 flex flex-col gap-2">
      <input aria-label="Task title" className={inputCls} value={t.title} onChange={(e) => setT({ ...t, title: e.target.value })} />
      <div className="grid grid-cols-3 gap-2">
        <Sel aria-label="Owner" className="text-xs! px-1.5!" value={t.owner_id || 'T01'} onChange={(v) => setT({ ...t, owner_id: v })} options={Object.entries(db.owners)} />
        <Sel aria-label="Priority" className="text-xs! px-1.5!" value={t.priority} onChange={(v) => setT({ ...t, priority: v })} options={['High', 'Medium', 'Low']} />
        <input aria-label="Deadline" type="date" className={cx(inputCls, 'text-xs! px-1.5!')} value={t.due} onChange={(e) => setT({ ...t, due: e.target.value })} />
      </div>
      <div className="flex gap-2"><Btn size="sm" kind="primary" onClick={() => onConfirm(t)}><LuCheck aria-hidden /> Confirm and add to board</Btn><Btn size="sm" onClick={onCancel}>Cancel</Btn></div>
    </div>
  );
}

function Answer({ msg, st, act, onAsk, mark }) {
  const a = msg.a; const [open, setOpen] = useState(null);
  const badge = SCOPE_BADGE[a.scope];
  const run = (i, x, edited) => {
    let note = 'Done';
    if (x.type === 'task') { const id = act.addTask({ ...x.task, ...(edited || {}), source: 'copilot' }); note = `Added to Execute as ${id}`; }
    else if (x.type === 'update_opp') { act.updateOpp(x.oppId, x.patch); note = 'Change applied; all views recalculated'; }
    else if (x.type === 'campaign_status') { act.setCampaign(x.id, { status: x.status }); note = `Campaign marked ${x.status}`; }
    else if (x.type === 'open_opps') { act.openOpps(x.brandIds); note = 'Opportunity opened'; }
    mark(msg.id, i, note); setOpen(null);
  };
  return (
    <div className="flex flex-col gap-2 text-[13px] text-ink">
      {(badge || a.via === 'claude') && <div className="flex flex-wrap gap-1.5">{badge && <Pill tone={badge[0]}>{badge[1]}</Pill>}{a.via === 'claude' && <Pill tone="accent"><LuSparkles aria-hidden /> Claude, with engine tools</Pill>}</div>}
      {a.lines.map((l, i) => { const mm = l.match(/^(\d+)\.\s(.*)$/); return mm ? <div key={i} className="flex gap-2"><span className="num mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accentsoft text-[11px] font-semibold text-accent">{mm[1]}</span><p className="text-muted"><Rich text={mm[2]} /></p></div> : <p key={i} className="text-muted"><Rich text={l} /></p>; })}
      {a.table && (
        <div className="overflow-x-auto scroll-thin rounded-lg border border-line">
          <table className="w-full text-xs">
            <thead><tr className="bg-panel2 text-left text-faint">{a.table.cols.map((c, i) => <th key={i} className="px-2 py-1.5 font-medium whitespace-nowrap">{c}</th>)}</tr></thead>
            <tbody>{a.table.rows.map((r, ri) => <tr key={ri} className="border-t border-line">{r.map((c, ci) => <td key={ci} className={cx('px-2 py-1.5', ci === 0 ? 'font-medium' : 'num whitespace-nowrap text-muted')}>{c}</td>)}</tr>)}</tbody>
          </table>
          {a.table.more > 0 && <div className="border-t border-line px-2 py-1 text-[11px] text-faint">and {a.table.more} more; filter under Diagnose to see all</div>}
        </div>
      )}
      {a.actions.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {a.actions.map((x, i) => {
            const done = msg.done && msg.done[i];
            if (x.type === 'noop') return <Pill key={i} tone="good" className="self-start whitespace-normal!"><LuCheck aria-hidden /> {x.label}</Pill>;
            if (done) return <div key={i} className="flex flex-wrap items-center gap-2"><Pill tone="good" className="whitespace-normal!"><LuCheck aria-hidden /> {done}</Pill>{x.type === 'task' && <button type="button" className="text-xs text-accent underline cursor-pointer" onClick={() => act.go('execute')}>Open the board</button>}</div>;
            return (
              <div key={i}>
                <button type="button" onClick={() => setOpen(open === i ? null : i)} className="w-full text-left rounded-lg border border-accent bg-accentsoft px-2.5 py-1.5 text-xs font-medium text-accent cursor-pointer hover:opacity-85 flex items-start gap-1.5"><LuPlus className="mt-0.5 shrink-0" aria-hidden /><span>{x.label}</span></button>
                {open === i && (x.type === 'task'
                  ? <TaskConfirm task={x.task} st={st} onConfirm={(t) => run(i, x, t)} onCancel={() => setOpen(null)} />
                  : <div className="mt-1.5 flex items-center gap-2 text-xs text-muted">Apply this change to the workspace?<Btn size="sm" kind="primary" onClick={() => run(i, x)}>Apply</Btn><Btn size="sm" onClick={() => setOpen(null)}>Cancel</Btn></div>)}
              </div>
            );
          })}
        </div>
      )}
      {(a.plan || a.evidence.length > 0 || a.assumptions.length > 0) && (
        <details className="rounded-lg bg-panel2 border border-line px-2.5 py-1.5 text-[11px] text-muted" open={a.scope !== 'answer' ? undefined : undefined}>
          <summary className="cursor-pointer select-none text-faint">How this was worked out</summary>
          {a.plan && <p className="mt-1"><b className="text-ink font-medium">Read as:</b> {a.plan}</p>}
          {a.evidence.map((e, i) => <p key={'e' + i}><b className="text-ink font-medium">Evidence:</b> {e}</p>)}
          {a.assumptions.map((e, i) => <p key={'a' + i}><b className="text-warn font-medium">Assumption:</b> {e}</p>)}
        </details>
      )}
      {a.suggest.length > 0 && <div className="flex flex-wrap gap-1.5">{a.suggest.map((s) => <button key={s} type="button" onClick={() => onAsk(s)} className="rounded-full border border-line bg-panel px-2 py-0.5 text-[11px] text-muted hover:text-accent hover:border-accent cursor-pointer">{s}</button>)}</div>}
    </div>
  );
}

function Copilot({ st, act, onClose }) {
  const [msgs, setMsgs] = useState([{ id: 0, role: 'bot', a: { scope: 'answer', lines: ['I answer from the sponsorship dataset and this workspace, as of the snapshot date. I compute every figure from the live records, and I say so when the data cannot answer.'], table: null, actions: [], evidence: [], assumptions: [], suggest: [], plan: null } }]);
  const [text, setText] = useState(''), [busy, setBusy] = useState(false), [sample, setSample] = useState(null), [useLLM, setUseLLM] = useState(true);
  const ctx = useRef({}), envRef = useRef({ db, st }), ctl = useRef(null), end = useRef(null), nextId = useRef(1);
  envRef.current = { db, st };
  useEffect(() => { let on = true; try { if (window.claude && typeof window.claude.use === 'function') window.claude.use('sample').then((fn) => { if (on && typeof fn === 'function') setSample(() => fn); }).catch(() => {}); } catch (e) { /* no runtime */ } return () => { on = false; }; }, []);
  useEffect(() => { if (end.current) end.current.scrollTop = end.current.scrollHeight; }, [msgs, busy]);
  const mark = (id, i, note) => setMsgs((ms) => ms.map((m) => (m.id === id ? { ...m, done: { ...(m.done || {}), [i]: note } } : m)));
  const push = (m) => setMsgs((ms) => [...ms, { id: nextId.current++, ...m }]);

  const send = useCallback(async (q0) => {
    const q = (q0 ?? text).trim(); if (!q || busy) return;
    setText(''); push({ role: 'user', text: q });
    const local = ask(q, envRef.current, ctx.current);
    if (local.ctx) ctx.current = { last: local.ctx };
    if (!(local.scope === 'unknown' && sample && useLLM)) { push({ role: 'bot', a: local }); return; }
    setBusy(true); ctl.current = new AbortController();
    try {
      const history = msgs.slice(-6).filter((m) => m.id !== 0).map((m) => (m.role === 'user' ? { role: 'user', content: m.text } : { role: 'assistant', content: m.a.lines.join('\n').slice(0, 700) || '(table)' }));
      let tools; try { const lim = await sample.limits(); if (lim && lim.tools) tools = llmTools(() => envRef.current); } catch (e) { tools = undefined; }
      const obj = await sample.json([{ role: 'user', content: llmBrief(envRef.current) }, ...history, { role: 'user', content: q }], { signal: ctl.current.signal, cache: false, ...(tools ? { tools } : {}) });
      push({ role: 'bot', a: fromLLM(obj, envRef.current) });
    } catch (e) {
      const a = { ...local }; if (e && e.code !== 'cancelled') a.lines = [...a.lines, e && (e.code === 'not_granted' || e.code === 'sampling_disabled') ? 'Claude is not enabled for this view, so I stayed with the built-in engine.' : 'Claude could not be reached just now, so I stayed with the built-in engine.'];
      if (e && (e.code === 'not_granted' || e.code === 'sampling_disabled' || e.code === 'not_declared')) setSample(null);
      push({ role: 'bot', a });
    } finally { setBusy(false); ctl.current = null; }
  }, [text, busy, sample, useLLM, msgs]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-panel">
      <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
        <div className="min-w-0"><h2 className="flex items-center gap-1.5 text-sm font-semibold"><LuSparkles className="text-accent" aria-hidden /> Growth analyst</h2><p className="text-[11px] text-muted truncate">Grounded in the pipeline data · snapshot {fmtDate(st.asOf)}</p></div>
        <div className="flex items-center gap-1.5">
          {sample && <button type="button" onClick={() => setUseLLM(!useLLM)} aria-pressed={useLLM} title="When the built-in engine cannot read a question, hand it to Claude with the engine as its calculator" className={cx('rounded-full border px-2 py-0.5 text-[11px] cursor-pointer', useLLM ? 'border-accent bg-accentsoft text-accent' : 'border-line text-muted')}>Claude fallback {useLLM ? 'on' : 'off'}</button>}
          {onClose && <Btn size="sm" className="lg:hidden!" onClick={onClose} aria-label="Close analyst"><LuX aria-hidden /></Btn>}
        </div>
      </div>
      <div ref={end} className="flex-1 min-h-0 overflow-y-auto scroll-thin px-3.5 py-3 flex flex-col gap-3" aria-live="polite">
        {msgs.map((m) => (m.role === 'user'
          ? <div key={m.id} className="self-end max-w-[88%] rounded-xl rounded-br-sm bg-accent px-3 py-1.5 text-[13px] text-accentink">{m.text}</div>
          : <div key={m.id} className="rounded-xl rounded-bl-sm border border-line bg-panel px-3 py-2.5"><Answer msg={m} st={st} act={act} onAsk={send} mark={mark} /></div>))}
        {busy && <div className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-xs text-muted"><span className="dot-pulse flex gap-1"><span className="h-1.5 w-1.5 rounded-full bg-accent" /><span className="h-1.5 w-1.5 rounded-full bg-accent" /><span className="h-1.5 w-1.5 rounded-full bg-accent" /></span>Claude is working with the engine's tools<Btn size="sm" onClick={() => ctl.current && ctl.current.abort()}><LuSquare aria-hidden /> Stop</Btn></div>}
      </div>
      <div className="border-t border-line px-3.5 pt-2.5 pb-3 flex flex-col gap-2">
        <div className="flex gap-1.5 overflow-x-auto scroll-thin pb-1">
          {PILLS.map((p) => <button key={p} type="button" disabled={busy} onClick={() => send(p)} className="shrink-0 rounded-full border border-line bg-panel2 px-2.5 py-1 text-[11px] text-muted hover:border-accent hover:text-accent cursor-pointer disabled:opacity-50">{p}{p.includes('ticket') && <span className="text-faint"> · guardrail test</span>}</button>)}
        </div>
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <textarea id="copilot-input" aria-label="Ask the growth analyst" rows={2} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder="Ask a question, or say what to do: add a task, mark a deal confirmed"  className={cx(inputCls, 'resize-none')} />
          <Btn kind="primary" disabled={busy || !text.trim()} onClick={() => send()} aria-label="Send"><LuSend aria-hidden /></Btn>
        </form>
      </div>
    </div>
  );
}

// ---------------- app shell ----------------
function App() {
  const [st, setSt] = useState(() => load() || E.defaultState(db));
  const [persisted, setPersisted] = useState(true);
  const [route, setRoute] = useState(() => { const h = (typeof location !== 'undefined' ? location.hash : '').replace('#', ''); return ROUTES.some((r) => r[0] === h) ? h : 'measure'; });
  const [chat, setChat] = useState(false);
  const stRef = useRef(st); stRef.current = st;
  useEffect(() => { setPersisted(save(st)); }, [st]);
  useEffect(() => { const on = () => { const h = location.hash.replace('#', ''); if (ROUTES.some((r) => r[0] === h)) setRoute(h); }; window.addEventListener('hashchange', on); return () => window.removeEventListener('hashchange', on); }, []);
  const go = (r) => { setRoute(r); try { location.hash = r; } catch (e) { /* hash blocked */ } setChat(false); };
  const snap = useMemo(() => E.snapshot(db, st), [st]);
  const m = useMemo(() => E.metrics(db, st, snap), [st, snap]);

  const act = useMemo(() => ({
    persisted, go,
    addTask: (t) => { const id = 'T-' + String(stRef.current.seq).padStart(3, '0'); setSt((p) => E.addTask(db, p, t)); return id; },
    updateTask: (id, patch) => setSt((p) => E.updateTask(p, id, patch)),
    removeTask: (id) => setSt((p) => E.removeTask(p, id)),
    updateOpp: (id, patch, received) => setSt((p) => { let s = E.updateOpp(db, p, E.snapshot(db, p), id, patch); if (received != null && (received || 0) !== (p.receipts[id] || 0)) s = { ...s, receipts: { ...s.receipts, [id]: received }, log: [{ at: s.asOf, text: `Cash received recorded for ${id}: ${inr(received)}` }, ...s.log] }; return s; }),
    openOpps: (brandIds) => setSt((p) => {
      const s0 = E.snapshot(db, p), m0 = E.metrics(db, p, s0); let s = p;
      const load = Object.fromEntries(m0.byOwner.filter((o) => o.opps > 0).map((o) => [o.id, o.open]));
      for (const id of brandIds) {
        const b = s0.brands.find((x) => x.id === id); if (!b || b.hasOpp) continue;
        const c = m0.byCampaign.find((x) => x.id === b.campaign_id);
        const val = Math.round(((c && c.avgDeal) || m0.byGroup.warm.avgDeal || 90000) / 5000) * 5000;
        const owner = c && load[c.owner_id] != null ? c.owner_id : Object.entries(load).sort((a, b2) => a[1] - b2[1])[0]?.[0] || 'T01';
        load[owner] = (load[owner] || 0) + 1;
        s = E.addOpp(db, s, { brand_id: id, campaign_id: b.campaign_id, proposed: val, owner_id: owner });
      }
      return s;
    }),
    setCampaign: (id, patch) => setSt((p) => E.setCampaign(db, p, id, patch)),
    addCampaign: (c) => setSt((p) => E.addCampaign(db, p, c)),
    setPlan: (patch) => setSt((p) => ({ ...p, plan: { ...p.plan, ...patch } })),
    setBets: (bets) => setSt((p) => ({ ...p, bets })),
    reset: () => setSt(E.defaultState(db)),
  }), [persisted]);

  const lo = db.event.history_start, hi = db.event.history_end, span = Math.round(E.daysBetween(lo, hi));
  const day = Math.round(E.daysBetween(lo, st.asOf));
  const setAsOf = (d) => setSt((p) => ({ ...p, asOf: d }));
  const presets = [['2025-02-16', 'Week 4'], ['2025-03-15', 'Goal revised'], ['2025-04-03', '9 days out'], [hi, 'Dataset end']];
  const crit = m.alerts.filter((a) => a.severity === 'critical').length;
  const View = { measure: Measure, diagnose: Diagnose, decide: Decide, execute: Execute, data: DataView }[route];

  return (
    <div className="flex h-full flex-col">
      <header className="shrink-0 border-b border-line bg-panel px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div className="min-w-0">
            <h1 className="text-[15px] font-bold tracking-tight">Sponsor Growth Center</h1>
            <p className="text-[11px] text-muted">{db.event.name} · sponsorship cash before the festival · Mumbai plan</p>
          </div>
          <div className="flex flex-1 flex-wrap items-center gap-x-3 gap-y-1.5 min-w-[16rem]">
            <label htmlFor="asof" className="flex items-center gap-1.5 text-xs text-muted whitespace-nowrap"><LuCalendarDays aria-hidden /> Snapshot</label>
            <input id="asof" type="range" min={0} max={span} value={day} onChange={(e) => setAsOf(E.addDays(lo, +e.target.value))} className="flex-1 min-w-[8rem] max-w-xs cursor-pointer" aria-valuetext={fmtDate(st.asOf)} />
            <span className="num text-[13px] font-semibold whitespace-nowrap">{fmtDate(st.asOf)}</span>
            <div className="flex flex-wrap gap-1.5">{presets.map(([d, l]) => <button key={d} type="button" onClick={() => setAsOf(d)} className={cx('rounded-full border px-2 py-0.5 text-[11px] cursor-pointer', st.asOf === d ? 'border-accent bg-accentsoft text-accent' : 'border-line text-muted hover:text-ink')}>{l} · {fmtDateShort(d)}</button>)}</div>
          </div>
          <div className="flex items-center gap-2">
            <Pill tone={snap.eventOver ? 'neutral' : snap.daysToEvent <= 14 ? 'warn' : 'accent'}>{snap.eventOver ? `Festival ended ${fmtDateShort(snap.eventEnd)}` : snap.daysToEvent > 0 ? `${snap.daysToEvent} days to the festival` : 'Festival under way'}</Pill>
            <Btn size="sm" kind="soft" className="lg:hidden!" onClick={() => setChat(true)}><LuMessageSquare aria-hidden /> Analyst</Btn>
          </div>
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <main className="min-w-0 flex-1 overflow-y-auto scroll-thin">
          <nav className="sticky top-0 z-10 flex gap-1 overflow-x-auto border-b border-line bg-bg/95 px-4 pt-2 backdrop-blur" aria-label="Views">
            {ROUTES.map(([k, label, Icon]) => (
              <a key={k} href={'#' + k} onClick={(e) => { e.preventDefault(); go(k); }} aria-current={route === k ? 'page' : undefined} className={cx('flex items-center gap-1.5 whitespace-nowrap rounded-t-lg border border-b-0 px-3 py-1.5 text-[13px] font-medium', route === k ? 'border-line bg-panel text-accent' : 'border-transparent text-muted hover:text-ink')}>
                <Icon aria-hidden /> {label}{k === 'diagnose' && crit > 0 && <span className="num rounded-full bg-critsoft px-1.5 text-[10px] font-semibold text-crit">{crit}</span>}{k === 'execute' && m.exec.open > 0 && <span className="num rounded-full bg-panel2 border border-line px-1.5 text-[10px] text-muted">{m.exec.open}</span>}
              </a>
            ))}
          </nav>
          <div className="mx-auto max-w-[1500px] p-4">
            {st.asOf !== hi && <p className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-accentsoft px-3 py-1.5 text-xs text-accent">Showing the pipeline as it stood at the end of {fmtDate(st.asOf)}. Later records are not read. <button type="button" className="underline cursor-pointer" onClick={() => setAsOf(hi)}>Back to dataset end <LuArrowRight className="inline" aria-hidden /></button></p>}
            <View db={db} st={st} snap={snap} m={m} act={act} />
            <footer className="mt-6 pb-2 text-[11px] text-faint">Source: Sponsor Dataset.xlsx (synthetic; {db.event.name} is fictional). Cash targets, collection rate, budgets and scenario rates are plan assumptions and are labelled as such.</footer>
          </div>
        </main>
        <aside aria-label="Growth analyst" onClick={() => setChat(false)} className={cx('lg:static lg:z-auto lg:flex lg:w-[390px] lg:shrink-0 lg:border-l lg:border-line lg:bg-transparent', chat ? 'fixed inset-0 z-50 flex justify-end bg-black/40' : 'hidden')}>
          <div className="h-full w-full max-w-md lg:max-w-none" onClick={(e) => e.stopPropagation()}><Copilot st={st} act={act} onClose={() => setChat(false)} /></div>
        </aside>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
