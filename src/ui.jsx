import { useState, useRef } from 'react';
import { inr, pct, fmtDate, fmtDateShort } from './engine.js';

export const cx = (...a) => a.filter(Boolean).join(' ');

export function Card({ title, sub, right, children, className = '', pad = true }) {
  return (
    <section className={cx('bg-panel border border-line rounded-xl', className)}>
      {(title || right) && (
        <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 pt-3.5 pb-2">
          <div className="min-w-0">
            <h3 className="text-[13px] font-semibold tracking-wide text-ink">{title}</h3>
            {sub && <p className="text-xs text-muted mt-0.5 max-w-[70ch]">{sub}</p>}
          </div>
          {right}
        </header>
      )}
      <div className={pad ? 'px-4 pb-4' : ''}>{children}</div>
    </section>
  );
}

const TONES = {
  neutral: 'bg-panel2 text-muted border-line', accent: 'bg-accentsoft text-accent border-transparent',
  good: 'bg-goodsoft text-good border-transparent', warn: 'bg-warnsoft text-warn border-transparent', crit: 'bg-critsoft text-crit border-transparent',
};
export const Pill = ({ tone = 'neutral', children, className = '' }) => (
  <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium', TONES[tone], className)}>{children}</span>
);
export const verdictTone = (v) => (v.startsWith('Scale') ? 'good' : v === 'Stop' || v === 'Stopped' ? 'crit' : v === 'Change' || v === 'Paused' ? 'warn' : 'neutral');
export const stageTone = (s) => (s === 'partner_confirmed' ? 'good' : s === 'lost' || s === 'withdrawn' ? 'crit' : s === 'negotiating' ? 'accent' : 'neutral');

export function Btn({ kind = 'ghost', size = 'md', className = '', children, ...p }) {
  const k = { primary: 'bg-accent text-accentink hover:opacity-90 border-transparent', ghost: 'bg-panel text-ink border-line hover:bg-panel2', soft: 'bg-accentsoft text-accent border-transparent hover:opacity-85', danger: 'bg-panel text-crit border-line hover:bg-critsoft' }[kind];
  return <button type="button" className={cx('inline-flex items-center justify-center gap-1.5 rounded-lg border font-medium transition-opacity disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer', size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-[13px]', k, className)} {...p}>{children}</button>;
}
export const Field = ({ label, children, className = '' }) => (
  <label className={cx('flex flex-col gap-1 text-xs text-muted min-w-0', className)}><span>{label}</span>{children}</label>
);
export const inputCls = 'w-full rounded-lg border border-line bg-panel px-2 py-1.5 text-[13px] text-ink';
export const Sel = ({ value, onChange, options, id, className = '', ...p }) => (
  <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={cx(inputCls, 'cursor-pointer', className)} {...p}>
    {options.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o} value={o}>{o}</option>))}
  </select>
);

export function DataTable({ cols, rows, dense, onRow, empty = 'Nothing matches.' }) {
  return (
    <div className="overflow-x-auto scroll-thin">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wider text-faint">
            {cols.map((c, i) => <th key={i} className={cx('font-medium py-2 px-2 first:pl-4 last:pr-4 whitespace-nowrap', c.num && 'text-right')}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={cols.length} className="px-4 py-6 text-center text-muted">{empty}</td></tr>}
          {rows.map((r, ri) => (
            <tr key={r.key ?? ri} onClick={onRow ? () => onRow(r) : undefined} className={cx('border-t border-line', onRow && 'cursor-pointer hover:bg-panel2')}>
              {cols.map((c, i) => <td key={i} className={cx('px-2 first:pl-4 last:pr-4 align-top', dense ? 'py-1.5' : 'py-2', c.num && 'text-right num', c.wrap ? 'min-w-[14rem]' : 'whitespace-nowrap')}>{c.render(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Meter({ value, marks = [], tone = 'accent', max }) {
  const top = max || Math.max(value, ...marks.map((m) => m.v)) * 1.04 || 1;
  const sorted = [...marks].sort((a, b) => a.v - b.v);
  return (
    <div className={cx('relative h-2 rounded-full bg-panel2 border border-line mb-5', sorted.length > 1 ? 'mt-6' : 'mt-2')}>
      <div className={cx('absolute inset-y-0 left-0 rounded-full', tone === 'good' ? 'bg-good' : 'bg-accent')} style={{ width: `${Math.min(100, (value / top) * 100)}%` }} />
      {sorted.map((m, i) => { const left = Math.min(100, (m.v / top) * 100); const up = sorted.length > 1 && i === 0; return (
        <div key={m.label} className="absolute -top-1 h-4 border-l-2 border-ink/70" style={{ left: `${left}%` }}>
          <span className={cx('absolute whitespace-nowrap text-[10px] text-muted', up ? '-top-4' : 'top-4', left > 70 ? 'right-0' : left < 25 ? 'left-0' : '-translate-x-1/2')}>{m.label}</span>
        </div>); })}
    </div>
  );
}

// ---------- charts ----------
export const Legend = ({ items }) => (
  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
    {items.map((it) => <span key={it.label} className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: it.color, opacity: it.opacity ?? 1 }} />{it.label}</span>)}
  </div>
);

export function FunnelChart({ steps }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...steps.map((s) => s.n));
  return (
    <div>
      <Legend items={[{ label: 'Warm channels (introductions, inbound form)', color: 'var(--warm)' }, { label: 'Cold channels (email, LinkedIn)', color: 'var(--cold)' }]} />
      <div className="mt-3 flex flex-col gap-1.5" onMouseLeave={() => setHover(null)}>
        {steps.map((s, i) => {
          const prev = i ? steps[i - 1] : null;
          const conv = prev && prev.n ? s.n / prev.n : null;
          return (
            <div key={s.key}>
              {s.key === 'opp' && <div className="my-1.5 flex items-center gap-2 text-[10px] uppercase tracking-wider text-faint"><span className="h-px flex-1 bg-line" />brands above · opportunities below<span className="h-px flex-1 bg-line" /></div>}
              <div className="grid grid-cols-[7.5rem_1fr_5.5rem] sm:grid-cols-[9.5rem_1fr_6.5rem] items-center gap-2" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0}>
                <span className="text-xs text-muted truncate" title={s.label}>{s.label}</span>
                <div className="flex h-5 gap-[2px]">
                  {s.warm > 0 && <div className="h-full rounded-l-[4px] last:rounded-r-[4px]" style={{ width: `${(s.warm / max) * 100}%`, background: 'var(--warm)', opacity: hover == null || hover === i ? 1 : 0.55 }} />}
                  {s.cold > 0 && <div className="h-full rounded-r-[4px] first:rounded-l-[4px]" style={{ width: `${(s.cold / max) * 100}%`, background: 'var(--cold)', opacity: hover == null || hover === i ? 1 : 0.55 }} />}
                </div>
                <span className="text-xs num text-ink text-right">{s.n}{conv != null && <span className="text-faint"> · {pct(conv)}</span>}</span>
              </div>
              {hover === i && <div className="ml-[8rem] sm:ml-[10rem] mt-1 mb-1 inline-block rounded-md border border-line bg-panel2 px-2 py-1 text-[11px] text-muted"><b className="text-ink">{s.label}</b>: {s.warm} warm, {s.cold} cold{conv != null && `; ${pct(conv)} of ${prev.label.toLowerCase()}`}{s.value != null && `; ${inr(s.value)} confirmed`}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PaceChart({ data, need, markers = [] }) {
  const [hi, setHi] = useState(null);
  const ref = useRef(null);
  const W = 640, H = 230, L = 46, R = 14, T = 14, B = 26;
  const n = data.length;
  const maxV = Math.max(need || 0, ...data.map((d) => d.value), 100000);
  const step = maxV > 3000000 ? 1000000 : 500000;
  const top = Math.ceil((maxV * 1.06) / step) * step;
  const x = (i) => L + (n > 1 ? (i / (n - 1)) * (W - L - R) : 0);
  const y = (v) => T + (1 - v / top) * (H - T - B);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join('');
  const area = `${line}L${x(n - 1).toFixed(1)},${y(0)}L${x(0)},${y(0)}Z`;
  const ticks = []; for (let v = 0; v <= top; v += step) ticks.push(v);
  const xt = data.map((d, i) => ({ d, i })).filter(({ d }) => d.day.endsWith('-01') || d.day.endsWith('-15'));
  const move = (e) => { const r = ref.current.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; setHi(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1))))); };
  const last = data[n - 1], h = hi != null ? data[hi] : null;
  return (
    <div className="relative">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={`Cumulative confirmed value, reaching ${inr(last.value)} on ${fmtDate(last.day)}`} onMouseMove={move} onMouseLeave={() => setHi(null)}>
        {ticks.map((v) => (<g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth="1" /><text x={L - 6} y={y(v) + 3.5} textAnchor="end" fontSize="10" fill="var(--muted)" className="num">{v === 0 ? '0' : inr(v)}</text></g>))}
        {xt.map(({ d, i }) => <text key={d.day} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--muted)">{fmtDateShort(d.day)}</text>)}
        {need > 0 && need <= top && (<g><line x1={L} x2={W - R} y1={y(need)} y2={y(need)} stroke="var(--ink)" strokeWidth="1" strokeDasharray="4 4" opacity="0.6" /><text x={L + 6} y={y(need) - 5} fontSize="10" fill="var(--muted)">Confirmed value needed for the base cash target · {inr(need)}</text></g>)}
        {markers.map((mk) => { const i = data.findIndex((d) => d.day === mk.day); if (i < 0) return null; return (<g key={mk.label}><line x1={x(i)} x2={x(i)} y1={T} y2={y(0)} stroke="var(--faint)" strokeWidth="1" strokeDasharray="2 3" /><text x={x(i) + (i > n * 0.8 ? -4 : 4)} y={T + 9 + (mk.dy || 0)} textAnchor={i > n * 0.8 ? 'end' : 'start'} fontSize="10" fill="var(--muted)">{mk.label}</text></g>); })}
        <path d={area} fill="var(--accent)" opacity="0.1" />
        <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
        <circle cx={x(n - 1)} cy={y(last.value)} r="4" fill="var(--accent)" stroke="var(--panel)" strokeWidth="2" />
        {h && (<g><line x1={x(hi)} x2={x(hi)} y1={T} y2={y(0)} stroke="var(--ink)" strokeWidth="1" opacity="0.35" /><circle cx={x(hi)} cy={y(h.value)} r="4" fill="var(--accent)" stroke="var(--panel)" strokeWidth="2" /></g>)}
      </svg>
      {h && <div className="pointer-events-none absolute top-1 rounded-md border border-line bg-panel px-2 py-1 text-[11px] shadow-sm" style={{ left: `${Math.min(72, Math.max(8, (x(hi) / W) * 100))}%` }}><b>{fmtDate(h.day)}</b><br /><span className="num">{inr(h.value)}</span> confirmed · {h.count} partners</div>}
    </div>
  );
}

export function EffortChart({ rows }) {
  const groups = [['warm', 'Warm channels'], ['cold', 'Cold channels']];
  return (
    <div>
      <Legend items={[{ label: 'Share of first touches (lighter bar)', color: 'var(--muted)', opacity: 0.4 }, { label: 'Share of confirmed value (solid bar)', color: 'var(--muted)' }]} />
      <div className="mt-3 flex flex-col gap-3">
        {groups.map(([g, label]) => (
          <div key={g} className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-faint"><span className="h-2 w-2 rounded-sm" style={{ background: `var(--${g})` }} />{label}</div>
            {rows.filter((r) => r.group === g).map((r) => (
              <div key={r.id} className="grid grid-cols-[8.5rem_1fr] sm:grid-cols-[11rem_1fr] items-center gap-2" title={`${r.name}: ${r.rootTouches} first touches, ${inr(r.signedValue)} confirmed`}>
                <span className="text-xs text-muted truncate">{r.name}</span>
                <div className="flex flex-col gap-[2px]">
                  <div className="flex items-center gap-2"><div className="h-2.5 rounded-r-[4px]" style={{ width: `${Math.max(0.5, r.touchShare * 78)}%`, background: `var(--${g})`, opacity: 0.4 }} /><span className="text-[11px] num text-muted whitespace-nowrap">{pct(r.touchShare)} of touches</span></div>
                  <div className="flex items-center gap-2"><div className="h-2.5 rounded-r-[4px]" style={{ width: `${Math.max(0.5, r.signedShare * 78)}%`, background: `var(--${g})` }} /><span className="text-[11px] num text-ink whitespace-nowrap">{pct(r.signedShare)} of value · {inr(r.signedValue)}</span></div>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// inline **bold** only; everything else is rendered as text
export function Rich({ text }) {
  const parts = String(text).split(/\*\*(.+?)\*\*/g);
  return <>{parts.map((p, i) => (i % 2 ? <strong key={i} className="font-semibold text-ink">{p}</strong> : <span key={i}>{p}</span>))}</>;
}
