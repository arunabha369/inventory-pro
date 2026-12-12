import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, BarChart3, Boxes, Cog, Download, HandCoins, IndianRupee, Receipt, TrendingUp, Wallet } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { PageHeader, StatTile, Tabs } from '../components/ui/kit';
import { Funnel, MonthlyBars, RankBars } from '../components/reports/ReportCharts';
import { reportService } from '../services/reportService';
import { downloadCsv, inr, inrShort } from '../utils/inventory';

type Range = 3 | 6 | 12;

const Panel: React.FC<{ title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }> = ({ title, subtitle, action, children, className = '' }) => (
  <section className={`surface p-5 sm:p-6 ${className}`}>
    <div className="mb-5 flex items-start justify-between gap-3">
      <div>
        <h2 className="font-display text-base font-bold text-text-primary">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-text-secondary">{subtitle}</p>}
      </div>
      {action}
    </div>
    {children}
  </section>
);

const agingColor: Record<string, string> = {
  'Not due': 'var(--series-2)',
  '0-30 days': '#d97706',
  '31-60 days': '#ea580c',
  '61-90 days': '#dc2626',
  '90+ days': '#9f1239'
};

export const Reports: React.FC = () => {
  const navigate = useNavigate();
  const [range, setRange] = useState<Range>(6);
  const { data: r, isLoading, isError, refetch } = useQuery({ queryKey: ['business-report', range], queryFn: () => reportService.getBusinessReport(range) });

  if (isError) {
    return (
      <div className="surface flex flex-col items-center gap-3 p-12 text-center">
        <AlertTriangle className="h-8 w-8 text-rose-500" />
        <p className="font-semibold">The reports could not load.</p>
        <Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>
      </div>
    );
  }

  const collectionRate = r && r.totals.invoiced ? Math.round((r.totals.collected / r.totals.invoiced) * 100) : 0;

  const exportCsv = () => {
    if (!r) return;
    downloadCsv(`business-report-${range}m.csv`, ['Month', 'Vehicles sold', 'Invoiced (INR)', 'Collected (INR)', 'Parts & repair billed (INR)'],
      r.months.map(m => [m.key, m.units, m.invoiced, m.collected, m.partsRevenue]));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Reports & Analytics"
        subtitle="Sales, collections, money owed, stock value and how enquiries turn into deliveries."
        actions={
          <>
            <Tabs<string> value={String(range)} onChange={v => setRange(Number(v) as Range)} items={[
              { value: '3', label: '3 months' }, { value: '6', label: '6 months' }, { value: '12', label: '12 months' }
            ]} />
            <Button variant="secondary" size="sm" leftIcon={<Download className="h-4 w-4" />} onClick={exportCsv} disabled={!r}>Export CSV</Button>
          </>
        }
      />

      {isLoading || !r ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[...Array(8)].map((_, i) => <div key={i} className="surface h-[118px] animate-pulse" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile label="Invoiced (all time)" value={inrShort(r.totals.invoiced)} icon={<Receipt className="h-5 w-5" />} tone="violet"
              hint={`${r.totals.unitsSold} vehicles · avg ${inrShort(r.totals.avgDealSize)}`} />
            <StatTile label="Collected" value={inrShort(r.totals.collected)} icon={<Wallet className="h-5 w-5" />} tone="emerald" hint={`${collectionRate}% of invoiced`} />
            <StatTile label="Still owed" value={inrShort(r.totals.outstanding)} icon={<HandCoins className="h-5 w-5" />} tone="amber"
              hint={`${inrShort(r.totals.overdue)} past due date`} onClick={() => navigate('/accounts')} />
            <StatTile label="Stock on hand" value={inrShort(r.stock.vehicleValue + r.stock.partsValue)} icon={<Boxes className="h-5 w-5" />} tone="sky"
              hint={`${r.stock.vehicleUnits} vehicles + ${inrShort(r.stock.partsValue)} parts`} onClick={() => navigate('/stock')} />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <Panel title="Invoiced vs collected" subtitle={`Vehicle sales by month, last ${range} months`} className="xl:col-span-2"
              action={<span className="chip border-border-custom text-text-secondary"><TrendingUp className="h-3.5 w-3.5" />This month {inrShort(r.totals.collectedThisMonth)} in</span>}>
              <MonthlyBars data={r.months.map(m => ({ label: m.label, a: m.invoiced, b: m.collected }))} aLabel="Invoiced" bLabel="Collected" />
            </Panel>
            <Panel title="Money owed by age" subtitle="Unpaid invoice balances, by days past due">
              <RankBars data={r.aging.map(a => ({ label: a.bucket, value: a.amount, sub: a.count ? `${a.count} invoice${a.count > 1 ? 's' : ''}` : undefined }))} />
              <div className="mt-5 flex h-2.5 overflow-hidden rounded-full bg-secondary-bg">
                {r.aging.filter(a => a.amount > 0).map(a => (
                  <div key={a.bucket} title={`${a.bucket}: ${inr(a.amount)}`} className="h-full border-r-2 border-card-bg last:border-r-0"
                    style={{ width: `${(a.amount / Math.max(1, r.totals.outstanding)) * 100}%`, background: agingColor[a.bucket] }} />
                ))}
              </div>
            </Panel>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
            <Panel title="Best-selling models" subtitle="By invoiced value, all time">
              <RankBars data={r.topModels.map(m => ({ label: m.name, value: m.revenue, sub: `${m.units} sold` }))} />
            </Panel>
            <Panel title="Client to delivery" subtitle="How many move to the next step">
              <Funnel data={r.funnel} />
              <div className="mt-5 flex items-center justify-between rounded-xl bg-secondary-bg/70 px-4 py-3 text-sm">
                <span className="text-text-secondary">Enquiries turned into clients</span>
                <span className="font-semibold text-text-primary">{r.enquiries.converted} of {r.enquiries.total}{r.enquiries.total ? ` · ${Math.round((r.enquiries.converted / r.enquiries.total) * 100)}%` : ''}</span>
              </div>
            </Panel>
            <Panel title="How customers pay" subtitle="Vehicle payments received, all time">
              <RankBars data={r.paymentMix.map(p => ({ label: p.method, value: p.amount }))} color="var(--series-2)" />
            </Panel>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile label="Parts & repair billed" value={inrShort(r.totals.partsRevenue)} icon={<Cog className="h-5 w-5" />} tone="violet"
              hint={`${inrShort(r.months.reduce((a, m) => a + m.partsRevenue, 0))} in the last ${range} months`} />
            <StatTile label="EMI interest earned" value={inrShort(r.totals.emiInterestEarned)} icon={<IndianRupee className="h-5 w-5" />} tone="emerald" onClick={() => navigate('/emi')} hint="From collected instalments" />
            <StatTile label="Spare parts on hand" value={inrShort(r.stock.partsValue)} icon={<Cog className="h-5 w-5" />} tone="sky"
              hint={`${r.stock.partSkus} parts · ${inrShort(r.stock.partsRetailValue)} at selling price`} onClick={() => navigate('/parts')} />
            <StatTile label="Low stock alerts" value={r.stock.lowVehicleModels + r.stock.lowParts} icon={<BarChart3 className="h-5 w-5" />}
              tone={r.stock.lowVehicleModels + r.stock.lowParts ? 'amber' : 'emerald'} hint={`${r.stock.lowVehicleModels} vehicle models · ${r.stock.lowParts} parts`} />
          </div>

          <Panel title="Month by month" subtitle="The figures behind the chart">
            <div className="-mx-5 overflow-x-auto sm:-mx-6">
              <table className="w-full min-w-[640px]">
                <thead className="bg-secondary-bg/60">
                  <tr>
                    <th className="th pl-6">Month</th>
                    <th className="th text-right">Vehicles sold</th>
                    <th className="th text-right">Invoiced</th>
                    <th className="th text-right">Collected</th>
                    <th className="th pr-6 text-right">Parts & repair</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-custom">
                  {[...r.months].reverse().map(m => (
                    <tr key={m.key} className="hover:bg-secondary-bg/50">
                      <td className="td pl-6 font-medium">{new Date(`${m.key}-01`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</td>
                      <td className="td text-right tabular-nums">{m.units}</td>
                      <td className="td text-right tabular-nums">{inr(m.invoiced)}</td>
                      <td className="td text-right tabular-nums">{inr(m.collected)}</td>
                      <td className="td pr-6 text-right tabular-nums">{inr(m.partsRevenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
};

export default Reports;
