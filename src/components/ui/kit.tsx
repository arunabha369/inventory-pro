import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

/** Page title block shared by the console pages. */
export const PageHeader: React.FC<{
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ eyebrow, title, subtitle, actions }) => (
  <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
    <div className="min-w-0">
      {eyebrow && <p className="kpi-label mb-1.5 text-primary-accent">{eyebrow}</p>}
      <h1 className="page-title">{title}</h1>
      {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-text-secondary">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
  </div>
);

export type Tone = 'violet' | 'sky' | 'emerald' | 'amber' | 'rose' | 'slate';

const toneTile: Record<Tone, string> = {
  violet: 'bg-slate-900 border border-border-custom text-primary-accent',
  sky: 'bg-slate-900 border border-border-custom text-blue-400',
  emerald: 'bg-slate-900 border border-border-custom text-emerald-400',
  amber: 'bg-slate-900 border border-border-custom text-amber-400',
  rose: 'bg-slate-900 border border-border-custom text-rose-400',
  slate: 'bg-slate-900 border border-border-custom text-text-secondary'
};

/** KPI tile: label, big value, a short hint and a tinted icon. */
export const StatTile: React.FC<{
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon: React.ReactNode;
  tone?: Tone;
  onClick?: () => void;
  emphasis?: boolean;
}> = ({ label, value, hint, icon, tone = 'violet', onClick, emphasis }) => (
  <div
    onClick={onClick}
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onKeyDown={onClick ? e => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}
    className={`surface group relative overflow-hidden p-5 transition-all duration-300 ${onClick ? 'cursor-pointer hover:shadow-md hover:border-slate-600 hover:-translate-y-0.5' : ''} ${emphasis ? 'ring-1 ring-primary-accent/25' : ''}`}
  >
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <p className="kpi-label">{label}</p>
        <p className="text-2xl font-black tracking-tight text-text-primary">{value}</p>
        {hint && <div className="text-xs text-text-secondary">{hint}</div>}
      </div>
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${toneTile[tone]} transition-all duration-300 group-hover:border-slate-500`}>
        {icon}
      </div>
    </div>
  </div>
);

const badgeTone: Record<Tone, string> = {
  violet: 'bg-primary-accent/10 text-primary-accent border-primary-accent/30',
  sky: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  amber: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  rose: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
  slate: 'bg-slate-800 text-slate-400 border-slate-700'
};

export const Badge: React.FC<{ tone?: Tone; children: React.ReactNode; dot?: boolean }> = ({ tone = 'slate', children, dot }) => (
  <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-extrabold uppercase ${badgeTone[tone]}`}>
    {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
    {children}
  </span>
);

/** Segmented tabs with counts. */
export function Tabs<T extends string>({ value, onChange, items }: {
  value: T;
  onChange: (v: T) => void;
  items: { value: T; label: string; count?: number }[];
}) {
  return (
    <div className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-border-custom bg-secondary-bg p-1">
      {items.map(it => (
        <button
          key={it.value}
          type="button"
          onClick={() => onChange(it.value)}
          className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
            value === it.value ? 'bg-primary-accent text-white shadow-lg shadow-blue-500/10' : 'text-text-secondary hover:text-text-primary hover:bg-slate-800/60'
          }`}
        >
          {it.label}
          {it.count !== undefined && (
            <span className={`rounded-md px-1.5 text-[10px] font-bold ${value === it.value ? 'bg-white/20 text-white' : 'bg-card-bg/60'}`}>{it.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export const EmptyState: React.FC<{ icon: React.ReactNode; title: string; text?: string; action?: React.ReactNode }> = ({ icon, title, text, action }) => (
  <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary-accent">{icon}</div>
    <p className="text-base font-bold text-text-primary">{title}</p>
    {text && <p className="mt-1 max-w-sm text-sm text-text-secondary">{text}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

/** Centered dialog with a header, scrollable body and footer. Esc and backdrop close it. */
export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, icon, footer, size = 'md', children }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    ref.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  const width = size === 'xl' ? 'max-w-4xl' : size === 'lg' ? 'max-w-2xl' : 'max-w-lg';
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-0 backdrop-blur-sm animate-fade-in sm:items-center sm:p-4"
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`flex max-h-[92vh] w-full ${width} flex-col overflow-hidden rounded-t-2xl border border-border-custom bg-card-bg shadow-xl outline-none animate-scale-in sm:rounded-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border-custom px-6 py-5">
          <div className="flex items-start gap-3">
            {icon && <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-accent">{icon}</div>}
            <div>
              <h3 className="text-base font-bold text-text-primary">{title}</h3>
              {subtitle && <p className="mt-0.5 text-xs text-text-secondary">{subtitle}</p>}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer rounded-lg p-1.5 text-text-secondary transition-colors hover:bg-secondary-bg hover:text-text-primary">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2.5 border-t border-border-custom bg-secondary-bg/50 px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
};

export const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode; className?: string }> = ({ label, hint, children, className = '' }) => (
  <label className={`block space-y-1.5 ${className}`}>
    <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider select-none">{label}</span>
    {children}
    {hint && <span className="block text-[11px] text-text-secondary/80">{hint}</span>}
  </label>
);

/** Thin progress bar, e.g. stock against reorder level or EMI paid. */
export const Meter: React.FC<{ value: number; max: number; tone?: 'brand' | 'emerald' | 'amber' | 'rose' }> = ({ value, max, tone = 'brand' }) => {
  const pct = Math.max(0, Math.min(100, max > 0 ? (value / max) * 100 : 0));
  const fill = tone === 'brand' ? 'brand-gradient' : tone === 'emerald' ? 'bg-emerald-500' : tone === 'amber' ? 'bg-amber-500' : 'bg-rose-500';
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary-bg">
      <div className={`h-full rounded-full ${fill} transition-all duration-500`} style={{ width: `${pct}%` }} />
    </div>
  );
};

/** Search box with an icon, styled like the rest of the console. */
export const SearchInput: React.FC<{ value: string; onChange: (v: string) => void; placeholder?: string; className?: string }> = ({ value, onChange, placeholder, className = '' }) => (
  <div className={`relative ${className}`}>
    <svg className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
    <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className="field h-10 w-full pl-10" />
  </div>
);
