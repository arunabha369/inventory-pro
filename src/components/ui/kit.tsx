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
  violet: 'bg-violet-500/12 text-violet-600 dark:text-violet-300',
  sky: 'bg-sky-500/12 text-sky-600 dark:text-sky-300',
  emerald: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-300',
  amber: 'bg-amber-500/14 text-amber-600 dark:text-amber-300',
  rose: 'bg-rose-500/12 text-rose-600 dark:text-rose-300',
  slate: 'bg-slate-500/12 text-slate-600 dark:text-slate-300'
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
    className={`surface group relative overflow-hidden p-5 transition-all duration-200 ${onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-pop hover:border-primary-accent/40' : ''} ${emphasis ? 'ring-1 ring-primary-accent/25' : ''}`}
  >
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 space-y-2">
        <p className="kpi-label">{label}</p>
        <p className="font-display text-[26px] font-extrabold leading-none tracking-tight text-text-primary">{value}</p>
        {hint && <div className="text-xs text-text-secondary">{hint}</div>}
      </div>
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${toneTile[tone]} transition-transform duration-300 group-hover:scale-105`}>
        {icon}
      </div>
    </div>
  </div>
);

const badgeTone: Record<Tone, string> = {
  violet: 'bg-violet-500/10 text-violet-700 dark:text-violet-300 ring-violet-500/20',
  sky: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 ring-sky-500/20',
  emerald: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-emerald-500/20',
  amber: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 ring-amber-500/25',
  rose: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 ring-rose-500/20',
  slate: 'bg-slate-500/10 text-slate-600 dark:text-slate-300 ring-slate-500/20'
};

export const Badge: React.FC<{ tone?: Tone; children: React.ReactNode; dot?: boolean }> = ({ tone = 'slate', children, dot }) => (
  <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${badgeTone[tone]}`}>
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
            value === it.value ? 'bg-card-bg text-text-primary shadow-card' : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          {it.label}
          {it.count !== undefined && (
            <span className={`rounded-md px-1.5 text-[10px] font-bold ${value === it.value ? 'bg-primary-soft text-primary-accent' : 'bg-card-bg/60'}`}>{it.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export const EmptyState: React.FC<{ icon: React.ReactNode; title: string; text?: string; action?: React.ReactNode }> = ({ icon, title, text, action }) => (
  <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary-accent">{icon}</div>
    <p className="font-display text-base font-bold text-text-primary">{title}</p>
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm animate-fade-in sm:items-center sm:p-4"
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`flex max-h-[92vh] w-full ${width} flex-col overflow-hidden rounded-t-2xl border border-border-custom bg-card-bg shadow-pop outline-none animate-scale-in sm:rounded-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border-custom px-6 py-5">
          <div className="flex items-start gap-3">
            {icon && <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-accent">{icon}</div>}
            <div>
              <h3 className="font-display text-base font-bold text-text-primary">{title}</h3>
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
    <span className="text-xs font-semibold text-text-secondary">{label}</span>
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
