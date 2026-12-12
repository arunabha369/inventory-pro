import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlarmClock, CalendarClock, CheckCircle2, ChevronDown, Download, HandCoins, IndianRupee, Percent, Plus, Trash2, Wallet } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Badge, EmptyState, Field, Meter, Modal, PageHeader, SearchInput, StatTile, Tabs, type Tone } from '../components/ui/kit';
import { emiService } from '../services/emiService';
import { addMonths, downloadCsv, inr, inrShort, installmentState, installmentTotal, previewEmi, type InstallmentState } from '../utils/inventory';
import { localDateStr } from '../utils/date';
import { invalidateSalesAndStock } from '../utils/invalidateQueries';
import type { PaymentMethod } from '../types';
import type { EmiInstallment, EmiPlan } from '../types/inventory';

type View = 'active' | 'closed' | 'all';

const METHODS: PaymentMethod[] = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Vehicle Loan / Finance', 'Other'];

const stateBadge: Record<InstallmentState, { tone: Tone; label: string }> = {
  paid: { tone: 'emerald', label: 'Paid' },
  overdue: { tone: 'rose', label: 'Overdue' },
  'due-soon': { tone: 'amber', label: 'Due this week' },
  upcoming: { tone: 'slate', label: 'Upcoming' }
};

const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const invalidateEmi = (qc: ReturnType<typeof useQueryClient>) => invalidateSalesAndStock(qc);

const CreatePlanModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const qc = useQueryClient();
  const { data: sales = [], isLoading } = useQuery({ queryKey: ['emi-eligible'], queryFn: emiService.eligibleSales });
  const [saleId, setSaleId] = useState('');
  const [tenure, setTenure] = useState('12');
  const [rate, setRate] = useState('12');
  const [firstDue, setFirstDue] = useState(addMonths(localDateStr(), 1));
  const [financier, setFinancier] = useState('In-house');
  const [notes, setNotes] = useState('');

  const sale = sales.find(s => s.id === saleId);
  const preview = previewEmi(sale?.outstanding || 0, Number(rate) || 0, Number(tenure) || 0);

  const create = useMutation({
    mutationFn: () => emiService.create({ saleId, tenure: Number(tenure), rate: Number(rate) || 0, firstDue, financier, notes }),
    onSuccess: () => { toast.success(`EMI plan created for ${sale?.invoice_number}`); invalidateEmi(qc); onClose(); },
    onError: (e: Error) => toast.error(e.message)
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      icon={<CalendarClock className="h-5 w-5" />}
      title="New EMI plan"
      subtitle="Splits what is still owed on an invoice into monthly instalments."
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" disabled={!sale || !Number(tenure)} isLoading={create.isPending} onClick={() => create.mutate()}>Create plan</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Invoice" className="sm:col-span-2" hint={!isLoading && sales.length === 0 ? 'Every invoice is either paid in full or already on a plan.' : undefined}>
          <select className="field" value={saleId} onChange={e => setSaleId(e.target.value)} autoFocus>
            <option value="">{isLoading ? 'Loading invoices...' : 'Choose an invoice with money owed'}</option>
            {sales.map(s => <option key={s.id} value={s.id}>{s.invoice_number} · {s.client_name} · {inr(s.outstanding)} owed</option>)}
          </select>
        </Field>
        <Field label="Tenure (months)">
          <select className="field" value={tenure} onChange={e => setTenure(e.target.value)}>
            {[3, 6, 9, 12, 18, 24, 36, 48, 60].map(n => <option key={n} value={n}>{n} months</option>)}
          </select>
        </Field>
        <Field label="Interest (flat, % per year)"><input className="field" type="number" min={0} max={60} step="0.1" value={rate} onChange={e => setRate(e.target.value)} /></Field>
        <Field label="First EMI date"><input className="field" type="date" value={firstDue} onChange={e => setFirstDue(e.target.value)} /></Field>
        <Field label="Financier"><input className="field" value={financier} onChange={e => setFinancier(e.target.value)} placeholder="In-house, bank or NBFC" /></Field>
        <Field label="Notes" className="sm:col-span-2"><input className="field" value={notes} onChange={e => setNotes(e.target.value)} /></Field>
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl brand-gradient p-[1px]">
        <div className="grid grid-cols-2 gap-4 rounded-[15px] bg-card-bg p-5 sm:grid-cols-4">
          <div><p className="kpi-label">Principal</p><p className="mt-1 font-display text-lg font-bold">{inr(sale?.outstanding || 0)}</p></div>
          <div><p className="kpi-label">Monthly EMI</p><p className="mt-1 font-display text-lg font-bold text-gradient">{inr(preview.emi)}</p></div>
          <div><p className="kpi-label">Interest</p><p className="mt-1 font-display text-lg font-bold">{inr(preview.totalInterest)}</p></div>
          <div><p className="kpi-label">Last EMI</p><p className="mt-1 font-display text-lg font-bold">{Number(tenure) ? fmtDate(addMonths(firstDue, Number(tenure) - 1)) : '—'}</p></div>
        </div>
      </div>
      {sale && <p className="mt-3 text-xs text-text-secondary">The invoice's due date moves to the last EMI date. The final instalment absorbs any rounding.</p>}
    </Modal>
  );
};

const PayModal: React.FC<{ plan: EmiPlan; inst: EmiInstallment; onClose: () => void }> = ({ plan, inst, onClose }) => {
  const qc = useQueryClient();
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [date, setDate] = useState(localDateStr());
  const [reference, setReference] = useState('');
  const pay = useMutation({
    mutationFn: () => emiService.payInstallment(inst.id, method, date, reference),
    onSuccess: () => { toast.success(`EMI ${inst.installment_no} of ${plan.tenure_months} recorded for ${plan.client_name}`); invalidateEmi(qc); onClose(); },
    onError: (e: Error) => toast.error(e.message)
  });
  return (
    <Modal
      open
      onClose={onClose}
      icon={<HandCoins className="h-5 w-5" />}
      title={`Collect EMI ${inst.installment_no} of ${plan.tenure_months}`}
      subtitle={`${plan.client_name} · ${plan.invoice_number}`}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" isLoading={pay.isPending} onClick={() => pay.mutate()}>Record {inr(installmentTotal(inst))}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3 rounded-xl bg-secondary-bg p-4 text-sm">
          <div><p className="kpi-label">Principal</p><p className="mt-1 font-semibold">{inr(inst.principal_part)}</p></div>
          <div><p className="kpi-label">Interest</p><p className="mt-1 font-semibold">{inr(inst.interest_part)}</p></div>
          <div><p className="kpi-label">Due</p><p className="mt-1 font-semibold">{fmtDate(inst.due_date)}</p></div>
        </div>
        <Field label="Paid by">
          <div className="flex flex-wrap gap-2">
            {METHODS.map(m => (
              <button key={m} type="button" onClick={() => setMethod(m)}
                className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold ${method === m ? 'border-primary-accent bg-primary-soft text-primary-accent' : 'border-border-custom text-text-secondary hover:text-text-primary'}`}>{m}</button>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Payment date"><input className="field" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
          <Field label="Reference"><input className="field" value={reference} onChange={e => setReference(e.target.value)} placeholder="UTR or cheque no." /></Field>
        </div>
        <p className="text-xs text-text-secondary">The principal is added to the invoice as a payment receipt, so Accounts stays in step.</p>
      </div>
    </Modal>
  );
};

const PlanCard: React.FC<{ plan: EmiPlan; onPay: (i: EmiInstallment) => void; onDelete: () => void }> = ({ plan, onPay, onDelete }) => {
  const [open, setOpen] = useState(false);
  const paid = plan.installments.filter(i => i.paid_on);
  const next = plan.installments.find(i => !i.paid_on);
  const nextState = next ? installmentState(next) : 'paid';
  const overdue = plan.installments.filter(i => installmentState(i) === 'overdue');

  return (
    <div className="surface overflow-hidden">
      <div className="p-5">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl brand-gradient font-display text-sm font-bold text-white shadow-lg shadow-primary-accent/20">
            {plan.client_name.split(' ').map(s => s[0]).slice(0, 2).join('')}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-base font-bold">{plan.client_name}</p>
              {overdue.length > 0 ? <Badge tone="rose" dot>{overdue.length} overdue</Badge> : next ? <Badge tone={stateBadge[nextState].tone} dot>{stateBadge[nextState].label}</Badge> : <Badge tone="emerald" dot>Closed</Badge>}
            </div>
            <p className="mt-0.5 text-xs text-text-secondary">
              <Link to={`/accounts/${plan.sale_id}`} className="font-medium text-primary-accent hover:underline">{plan.invoice_number}</Link> · {plan.vehicle_name} · {plan.financier}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {next && <Button size="sm" leftIcon={<HandCoins className="h-4 w-4" />} onClick={() => onPay(next)}>Collect</Button>}
            <button onClick={() => setOpen(o => !o)} aria-label="Show schedule" className="cursor-pointer rounded-xl border border-border-custom p-2 text-text-secondary hover:bg-secondary-bg hover:text-text-primary">
              <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 rounded-xl bg-secondary-bg/60 p-4 text-sm sm:grid-cols-4">
          <div><p className="kpi-label">Monthly EMI</p><p className="mt-1 font-semibold tabular-nums">{inr(plan.emi_amount)}</p></div>
          <div><p className="kpi-label">Next due</p><p className={`mt-1 font-semibold ${nextState === 'overdue' ? 'text-rose-600 dark:text-rose-300' : ''}`}>{next ? fmtDate(next.due_date) : '—'}</p></div>
          <div><p className="kpi-label">Left to collect</p><p className="mt-1 font-semibold tabular-nums">{inr(plan.installments.filter(i => !i.paid_on).reduce((a, i) => a + installmentTotal(i), 0))}</p></div>
          <div>
            <p className="kpi-label">Paid {paid.length} of {plan.tenure_months}</p>
            <div className="mt-2.5"><Meter value={paid.length} max={plan.tenure_months} tone={overdue.length ? 'rose' : 'brand'} /></div>
          </div>
        </div>
      </div>
      {open && (
        <div className="border-t border-border-custom bg-secondary-bg/40 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs text-text-secondary">
            <span>Principal {inr(plan.principal)} · {plan.interest_rate}% flat · interest {inr(plan.total_interest)} · {plan.tenure_months} months</span>
            {paid.length === 0 && <button onClick={onDelete} className="inline-flex cursor-pointer items-center gap-1 font-semibold text-rose-600 hover:underline dark:text-rose-300"><Trash2 className="h-3.5 w-3.5" />Remove plan</button>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead>
                <tr className="border-y border-border-custom">
                  <th className="th">#</th><th className="th">Due</th><th className="th text-right">Principal</th><th className="th text-right">Interest</th><th className="th text-right">EMI</th><th className="th">Status</th><th className="th" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border-custom">
                {plan.installments.map(i => {
                  const s = installmentState(i);
                  return (
                    <tr key={i.id}>
                      <td className="td text-text-secondary">{i.installment_no}</td>
                      <td className="td">{fmtDate(i.due_date)}</td>
                      <td className="td text-right tabular-nums">{inr(i.principal_part)}</td>
                      <td className="td text-right tabular-nums text-text-secondary">{inr(i.interest_part)}</td>
                      <td className="td text-right font-semibold tabular-nums">{inr(installmentTotal(i))}</td>
                      <td className="td"><Badge tone={stateBadge[s].tone}>{s === 'paid' ? `Paid ${fmtDate(i.paid_on!)}${i.payment_method ? ` · ${i.payment_method}` : ''}` : stateBadge[s].label}</Badge></td>
                      <td className="td text-right">{next?.id === i.id && <Button variant="secondary" size="sm" className="h-8" onClick={() => onPay(i)}>Collect</Button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export const EmiPlans: React.FC = () => {
  const qc = useQueryClient();
  const [view, setView] = useState<View>('active');
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [paying, setPaying] = useState<{ plan: EmiPlan; inst: EmiInstallment } | null>(null);
  const [deleting, setDeleting] = useState<EmiPlan | null>(null);

  const { data: plans = [], isLoading } = useQuery({ queryKey: ['emi-plans'], queryFn: emiService.listPlans });

  const del = useMutation({
    mutationFn: (p: EmiPlan) => emiService.deletePlan(p.id),
    onSuccess: () => { toast.success('EMI plan removed'); invalidateEmi(qc); setDeleting(null); },
    onError: (e: Error) => toast.error(e.message)
  });

  const stats = useMemo(() => {
    const today = localDateStr();
    const monthEnd = localDateStr(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0));
    const all = plans.flatMap(p => p.installments.map(i => ({ p, i })));
    const unpaid = all.filter(x => !x.i.paid_on);
    const overdue = unpaid.filter(x => x.i.due_date < today);
    const dueThisMonth = unpaid.filter(x => x.i.due_date >= today && x.i.due_date <= monthEnd);
    return {
      active: plans.filter(p => p.installments.some(i => !i.paid_on)).length,
      overdue,
      overdueAmount: overdue.reduce((a, x) => a + installmentTotal(x.i), 0),
      dueThisMonthAmount: dueThisMonth.reduce((a, x) => a + installmentTotal(x.i), 0),
      dueThisMonth,
      receivable: unpaid.reduce((a, x) => a + installmentTotal(x.i), 0),
      interestEarned: all.filter(x => x.i.paid_on).reduce((a, x) => a + x.i.interest_part, 0),
      upcoming: unpaid.filter(x => x.i.due_date <= addMonths(today, 1)).sort((a, b) => a.i.due_date.localeCompare(b.i.due_date)).slice(0, 8)
    };
  }, [plans]);

  const q = search.trim().toLowerCase();
  const shown = plans.filter(p => {
    const closed = p.installments.every(i => i.paid_on);
    if (view === 'active' && closed) return false;
    if (view === 'closed' && !closed) return false;
    return !q || `${p.client_name} ${p.invoice_number} ${p.vehicle_name} ${p.financier}`.toLowerCase().includes(q);
  });

  const exportCsv = () =>
    downloadCsv('emi-schedule.csv', ['Invoice', 'Client', 'Vehicle', 'Financier', 'EMI no.', 'Due date', 'Principal', 'Interest', 'EMI', 'Paid on', 'Method'],
      shown.flatMap(p => p.installments.map(i => [p.invoice_number, p.client_name, p.vehicle_name, p.financier, i.installment_no, i.due_date, i.principal_part, i.interest_part, installmentTotal(i), i.paid_on, i.payment_method])));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sales"
        title="EMI & Finance"
        subtitle="Instalment plans on invoices, who owes this month and what is late."
        actions={
          <>
            <Button variant="secondary" size="sm" leftIcon={<Download className="h-4 w-4" />} onClick={exportCsv}>Export schedule</Button>
            <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>New EMI plan</Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Active plans" value={stats.active} icon={<Wallet className="h-5 w-5" />} tone="violet" hint={`${inrShort(stats.receivable)} still to collect`} />
        <StatTile label="Due this month" value={inrShort(stats.dueThisMonthAmount)} icon={<CalendarClock className="h-5 w-5" />} tone="sky" hint={`${stats.dueThisMonth.length} instalment${stats.dueThisMonth.length === 1 ? '' : 's'}`} />
        <StatTile label="Overdue" value={inrShort(stats.overdueAmount)} icon={<AlarmClock className="h-5 w-5" />} tone={stats.overdue.length ? 'rose' : 'emerald'}
          hint={stats.overdue.length ? `${stats.overdue.length} instalment${stats.overdue.length === 1 ? "" : "s"} past due` : 'Everyone is on time'} />
        <StatTile label="Interest earned" value={inrShort(stats.interestEarned)} icon={<Percent className="h-5 w-5" />} tone="emerald" hint="From instalments collected" />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Tabs<View> value={view} onChange={setView} items={[
              { value: 'active', label: 'Active', count: stats.active },
              { value: 'closed', label: 'Closed', count: plans.length - stats.active },
              { value: 'all', label: 'All', count: plans.length }
            ]} />
            <SearchInput value={search} onChange={setSearch} placeholder="Client, invoice or vehicle" className="sm:w-64" />
          </div>
          {isLoading ? <div className="surface p-10 text-center text-sm text-text-secondary">Loading plans...</div> :
            shown.length === 0 ? (
              <div className="surface">
                <EmptyState icon={<CalendarClock className="h-6 w-6" />} title={plans.length ? 'No plans match' : 'No EMI plans yet'}
                  text="Turn the balance on any invoice into monthly instalments."
                  action={<Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>New EMI plan</Button>} />
              </div>
            ) : shown.map(p => (
              <PlanCard key={p.id} plan={p} onPay={inst => setPaying({ plan: p, inst })} onDelete={() => setDeleting(p)} />
            ))}
        </div>

        <div className="surface h-fit overflow-hidden xl:sticky xl:top-24">
          <div className="border-b border-border-custom px-5 py-4">
            <p className="font-display text-base font-bold">Collect next</p>
            <p className="text-xs text-text-secondary">Overdue and due within a month</p>
          </div>
          {stats.upcoming.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-5 py-10 text-center text-sm text-text-secondary">
              <CheckCircle2 className="h-8 w-8 text-emerald-500" />Nothing due in the next month.
            </div>
          ) : (
            <ul className="divide-y divide-border-custom">
              {stats.upcoming.map(({ p, i }) => {
                const s = installmentState(i);
                return (
                  <li key={i.id} className="flex items-center gap-3 px-5 py-3.5">
                    <div className={`flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl text-[10px] font-bold leading-tight ${s === 'overdue' ? 'bg-rose-500/12 text-rose-600 dark:text-rose-300' : s === 'due-soon' ? 'bg-amber-500/14 text-amber-600 dark:text-amber-300' : 'bg-secondary-bg text-text-secondary'}`}>
                      <span>{new Date(i.due_date).toLocaleDateString('en-IN', { day: '2-digit' })}</span>
                      <span className="uppercase">{new Date(i.due_date).toLocaleDateString('en-IN', { month: 'short' })}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{p.client_name}</p>
                      <p className="truncate text-xs text-text-secondary">EMI {i.installment_no}/{p.tenure_months} · {inr(installmentTotal(i))}</p>
                    </div>
                    <Button variant="secondary" size="sm" className="h-8 px-2.5" leftIcon={<IndianRupee className="h-3.5 w-3.5" />} onClick={() => setPaying({ plan: p, inst: i })}
                      disabled={p.installments.find(x => !x.paid_on)?.id !== i.id}>Collect</Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {creating && <CreatePlanModal onClose={() => setCreating(false)} />}
      {paying && <PayModal plan={paying.plan} inst={paying.inst} onClose={() => setPaying(null)} />}
      <ConfirmDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => { if (deleting) del.mutate(deleting); }}
        title="Remove this EMI plan?"
        message={deleting ? `The plan on ${deleting.invoice_number} has no payments yet, so it can be removed. The invoice itself stays as it is.` : ''}
        confirmText="Remove plan"
        variant="danger"
        isLoading={del.isPending}
      />
    </div>
  );
};

export default EmiPlans;
