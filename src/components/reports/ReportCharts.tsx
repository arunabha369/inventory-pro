import React, { useState } from 'react';
import { inr, inrShort } from '../../utils/inventory';

/** Two series per month as side-by-side bars on one rupee axis, with a hover tooltip. */
export const MonthlyBars: React.FC<{
  data: { label: string; a: number; b: number }[];
  aLabel: string;
  bLabel: string;
}> = ({ data, aLabel, bLabel }) => {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.flatMap(d => [d.a, d.b]));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(t => t * max);

  return (
    <div>
      <div className="mb-4 flex items-center gap-5 text-xs text-text-secondary">
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'var(--series-1)' }} />{aLabel}</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'var(--series-2)' }} />{bLabel}</span>
      </div>
      <div className="relative flex h-56 gap-3 pl-12">
        <div className="pointer-events-none absolute inset-y-0 left-0 right-0">
          {ticks.map((t, i) => (
            <div key={i} className="absolute left-0 right-0 flex items-center" style={{ bottom: `${(i / 4) * 100}%` }}>
              <span className="w-11 pr-2 text-right text-[10px] tabular-nums text-text-secondary">{inrShort(t)}</span>
              <span className="h-px flex-1 bg-border-custom/70" />
            </div>
          ))}
        </div>
        {data.map((d, i) => (
          <div
            key={d.label}
            className="relative z-10 flex flex-1 cursor-default flex-col justify-end"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            {hover === i && <div className="absolute inset-x-0 bottom-0 top-0 -mx-1 rounded-lg bg-secondary-bg/70" />}
            <div className="relative flex h-full items-end justify-center gap-[2px]">
              <div className="w-[38%] max-w-7 rounded-t transition-all duration-500" style={{ height: `${(d.a / max) * 100}%`, background: 'var(--series-1)', minHeight: d.a ? 2 : 0 }} />
              <div className="w-[38%] max-w-7 rounded-t transition-all duration-500" style={{ height: `${(d.b / max) * 100}%`, background: 'var(--series-2)', minHeight: d.b ? 2 : 0 }} />
            </div>
            {hover === i && (
              <div className="absolute bottom-full left-1/2 z-20 mb-2 w-44 -translate-x-1/2 rounded-xl border border-border-custom bg-card-bg p-3 text-xs shadow-pop">
                <p className="mb-1.5 font-semibold text-text-primary">{d.label}</p>
                <p className="flex justify-between text-text-secondary">{aLabel}<span className="font-semibold text-text-primary">{inr(d.a)}</span></p>
                <p className="flex justify-between text-text-secondary">{bLabel}<span className="font-semibold text-text-primary">{inr(d.b)}</span></p>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-3 pl-12">
        {data.map(d => <span key={d.label} className="flex-1 text-center text-[11px] font-medium text-text-secondary">{d.label}</span>)}
      </div>
    </div>
  );
};

/** Ranked horizontal bars in one hue; the value is printed beside each bar. */
export const RankBars: React.FC<{
  data: { label: string; value: number; sub?: string }[];
  format?: (v: number) => string;
  color?: string;
}> = ({ data, format = inr, color = 'var(--series-1)' }) => {
  const max = Math.max(1, ...data.map(d => d.value));
  if (!data.length) return <p className="py-8 text-center text-sm text-text-secondary">No data yet.</p>;
  return (
    <ul className="space-y-3.5">
      {data.map(d => (
        <li key={d.label} title={`${d.label}: ${format(d.value)}`}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-medium text-text-primary">{d.label}{d.sub && <span className="ml-2 text-xs font-normal text-text-secondary">{d.sub}</span>}</span>
            <span className="shrink-0 font-semibold tabular-nums text-text-primary">{format(d.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-secondary-bg">
            <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(d.value / max) * 100}%`, background: color, minWidth: d.value ? 4 : 0 }} />
          </div>
        </li>
      ))}
    </ul>
  );
};

/** Conversion funnel: each stage as a bar sized against the first, with the step-to-step rate. */
export const Funnel: React.FC<{ data: { stage: string; count: number }[] }> = ({ data }) => {
  const top = Math.max(1, data[0]?.count || 0);
  return (
    <div className="space-y-2.5">
      {data.map((d, i) => {
        const prev = i > 0 ? data[i - 1].count : null;
        const rate = prev ? Math.round((d.count / prev) * 100) : null;
        return (
          <div key={d.stage} className="flex items-center gap-3">
            <span className="w-20 shrink-0 text-xs font-medium text-text-secondary">{d.stage}</span>
            <div className="relative h-9 flex-1 overflow-hidden rounded-lg bg-secondary-bg">
              <div className="h-full rounded-lg transition-all duration-700" style={{ width: `${Math.max(4, (d.count / top) * 100)}%`, background: 'var(--series-1)', opacity: 1 - i * 0.16 }} />
            </div>
            <span className="w-20 shrink-0 text-right tabular-nums">
              <span className="text-sm font-bold text-text-primary">{d.count}</span>
              {rate !== null && <span className="ml-1.5 text-[11px] text-text-secondary">{rate}%</span>}
            </span>
          </div>
        );
      })}
    </div>
  );
};
