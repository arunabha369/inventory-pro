import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Boxes, Download, IndianRupee, PackageCheck, Plus, Truck } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../components/ui/Button';
import { Badge, EmptyState, Meter, PageHeader, SearchInput, StatTile, Tabs, type Tone } from '../components/ui/kit';
import { stockService } from '../services/inventoryService';
import { downloadCsv, inr, inrShort, stockHealth } from '../utils/inventory';
import type { StockModel } from '../types/inventory';

type View = 'models' | 'units' | 'movements';
type UnitFilter = 'All' | 'Available' | 'Reserved' | 'Sold';

const healthBadge = (m: StockModel) => {
  if (m.status === 'upcoming') return <Badge tone="violet">Upcoming</Badge>;
  const h = stockHealth(m.available, m.reorder_level);
  if (h === 'out') return <Badge tone="rose" dot>Out of stock</Badge>;
  if (h === 'low') return <Badge tone="amber" dot>Reorder</Badge>;
  return <Badge tone="emerald" dot>Healthy</Badge>;
};

const unitTone: Record<string, Tone> = { Available: 'emerald', Reserved: 'amber', Sold: 'slate' };

const ReorderCell: React.FC<{ model: StockModel }> = ({ model }) => {
  const qc = useQueryClient();
  const [value, setValue] = useState(String(model.reorder_level));
  const save = useMutation({
    mutationFn: (n: number) => stockService.setReorderLevel(model.id, n),
    onSuccess: () => {
      toast.success(`Reorder level for ${model.model} set to ${value}`);
      qc.invalidateQueries({ queryKey: ['stock-models'] });
      qc.invalidateQueries({ queryKey: ['business-report'] });
    },
    onError: (e: Error) => toast.error(e.message)
  });
  const commit = () => {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) return setValue(String(model.reorder_level));
    if (n !== model.reorder_level) save.mutate(n);
  };
  return (
    <input
      type="number"
      min={0}
      value={value}
      onChange={e => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      aria-label={`Reorder level for ${model.model}`}
      className="h-8 w-16 rounded-lg border border-border-custom bg-secondary-bg px-2 text-center text-sm text-text-primary outline-none focus:border-primary-accent"
    />
  );
};

export const StockCenter: React.FC = () => {
  const navigate = useNavigate();
  const [view, setView] = useState<View>('models');
  const [search, setSearch] = useState('');
  const [unitFilter, setUnitFilter] = useState<UnitFilter>('All');

  const { data: models = [], isLoading } = useQuery({ queryKey: ['stock-models'], queryFn: stockService.getModels });
  const { data: units = [] } = useQuery({ queryKey: ['stock-units'], queryFn: stockService.getUnits, enabled: view === 'units' });
  const { data: movements = [] } = useQuery({ queryKey: ['stock-movements'], queryFn: () => stockService.getMovements(), enabled: view === 'movements' });

  const totals = useMemo(() => {
    const inStock = models.reduce((a, m) => a + m.available + m.reserved, 0);
    return {
      inStock,
      available: models.reduce((a, m) => a + m.available, 0),
      reserved: models.reduce((a, m) => a + m.reserved, 0),
      sold: models.reduce((a, m) => a + m.sold, 0),
      value: models.reduce((a, m) => a + (m.available + m.reserved) * m.price, 0),
      needReorder: models.filter(m => m.status !== 'upcoming' && m.available <= m.reorder_level)
    };
  }, [models]);

  const q = search.trim().toLowerCase();
  const filteredModels = models.filter(m => !q || `${m.brand} ${m.model} ${m.variant || ''}`.toLowerCase().includes(q));
  const filteredUnits = units.filter(
    u => (unitFilter === 'All' || u.status === unitFilter) && (!q || `${u.chassis_number} ${u.vehicle_name} ${u.client_name || ''}`.toLowerCase().includes(q))
  );
  const filteredMoves = movements.filter(m => !q || `${m.vehicle_name} ${m.action} ${m.reason} ${m.notes || ''}`.toLowerCase().includes(q));

  const exportCsv = () => {
    if (view === 'units') {
      downloadCsv('vehicle-units.csv', ['Chassis', 'Vehicle', 'Status', 'Price (INR)', 'Client', 'Added'],
        filteredUnits.map(u => [u.chassis_number, u.vehicle_name, u.status, u.price, u.client_name, u.created_at.slice(0, 10)]));
    } else if (view === 'movements') {
      downloadCsv('vehicle-stock-movements.csv', ['Date', 'Vehicle', 'Action', 'Quantity', 'Reason', 'Notes', 'By'],
        filteredMoves.map(m => [m.created_at.slice(0, 10), m.vehicle_name, m.action, m.quantity, m.reason, m.notes, m.user_name]));
    } else {
      downloadCsv('vehicle-stock.csv', ['Brand', 'Model', 'Variant', 'Price (INR)', 'Available', 'Reserved', 'Sold', 'Reorder level', 'Stock value (INR)'],
        filteredModels.map(m => [m.brand, m.model, m.variant, m.price, m.available, m.reserved, m.sold, m.reorder_level, (m.available + m.reserved) * m.price]));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventory"
        title="Stock Center"
        subtitle="Every vehicle unit by chassis, what needs reordering and how stock moved."
        actions={
          <>
            <Button variant="secondary" size="sm" leftIcon={<Download className="h-4 w-4" />} onClick={exportCsv}>Export CSV</Button>
            <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => navigate('/cars/add')}>Add vehicle model</Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Units in stock" value={totals.inStock} icon={<Boxes className="h-5 w-5" />} tone="violet"
          hint={<span>{totals.available} available · {totals.reserved} reserved</span>} />
        <StatTile label="Stock value" value={inrShort(totals.value)} icon={<IndianRupee className="h-5 w-5" />} tone="sky"
          hint="At current selling price" />
        <StatTile label="Need reordering" value={totals.needReorder.length} icon={<AlertTriangle className="h-5 w-5" />}
          tone={totals.needReorder.length ? 'amber' : 'emerald'} hint={totals.needReorder.length ? 'Models at or under their reorder level' : 'All models above reorder level'} />
        <StatTile label="Units sold" value={totals.sold} icon={<PackageCheck className="h-5 w-5" />} tone="emerald" hint="All time" />
      </div>

      {totals.needReorder.length > 0 && (
        <div className="surface flex flex-col gap-3 border-amber-500/30 bg-amber-500/[0.06] p-4 sm:flex-row sm:items-center">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
            <Truck className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-text-primary">Time to restock {totals.needReorder.length} model{totals.needReorder.length > 1 ? 's' : ''}</p>
            <p className="truncate text-xs text-text-secondary">
              {totals.needReorder.slice(0, 4).map(m => `${m.model} (${m.available} left)`).join(' · ')}
              {totals.needReorder.length > 4 ? ` and ${totals.needReorder.length - 4} more` : ''}
            </p>
          </div>
        </div>
      )}

      <div className="surface overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border-custom p-4 lg:flex-row lg:items-center lg:justify-between">
          <Tabs<View>
            value={view}
            onChange={setView}
            items={[
              { value: 'models', label: 'Models', count: models.length },
              { value: 'units', label: 'Units by chassis', count: totals.inStock + totals.sold },
              { value: 'movements', label: 'Stock movements' }
            ]}
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {view === 'units' && (
              <Tabs<UnitFilter>
                value={unitFilter}
                onChange={setUnitFilter}
                items={(['All', 'Available', 'Reserved', 'Sold'] as UnitFilter[]).map(v => ({ value: v, label: v }))}
              />
            )}
            <SearchInput value={search} onChange={setSearch} placeholder={view === 'units' ? 'Chassis, model or client' : 'Search'} className="sm:w-64" />
          </div>
        </div>

        <div className="overflow-x-auto">
          {view === 'models' && (
            isLoading ? <div className="p-10 text-center text-sm text-text-secondary">Loading stock...</div> :
            filteredModels.length === 0 ? <EmptyState icon={<Boxes className="h-6 w-6" />} title="No vehicle models yet" text="Add a model and its chassis numbers to start tracking stock." /> :
            <table className="w-full min-w-[860px]">
              <thead className="bg-secondary-bg/60">
                <tr>
                  <th className="th">Model</th>
                  <th className="th text-right">Price</th>
                  <th className="th">Available</th>
                  <th className="th text-center">Reserved</th>
                  <th className="th text-center">Sold</th>
                  <th className="th text-center">Reorder at</th>
                  <th className="th text-right">Stock value</th>
                  <th className="th">Health</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-custom">
                {filteredModels.map(m => {
                  const h = stockHealth(m.available, m.reorder_level);
                  return (
                    <tr key={m.id} className="transition-colors hover:bg-secondary-bg/50">
                      <td className="td">
                        <button onClick={() => navigate(`/cars/view/${m.id}`)} className="cursor-pointer text-left">
                          <p className="font-semibold text-text-primary hover:text-primary-accent">{m.brand} {m.model}</p>
                          <p className="text-xs text-text-secondary">{m.variant || 'Standard'}</p>
                        </button>
                      </td>
                      <td className="td text-right tabular-nums">{inr(m.price)}</td>
                      <td className="td w-48">
                        <div className="flex items-center gap-3">
                          <span className="w-6 font-semibold tabular-nums">{m.available}</span>
                          <Meter value={m.available} max={Math.max(m.reorder_level * 3, m.available, 1)} tone={h === 'out' ? 'rose' : h === 'low' ? 'amber' : 'emerald'} />
                        </div>
                      </td>
                      <td className="td text-center tabular-nums">{m.reserved}</td>
                      <td className="td text-center tabular-nums text-text-secondary">{m.sold}</td>
                      <td className="td text-center"><ReorderCell model={m} /></td>
                      <td className="td text-right font-semibold tabular-nums">{inr((m.available + m.reserved) * m.price)}</td>
                      <td className="td">{healthBadge(m)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {view === 'units' && (
            filteredUnits.length === 0 ? <EmptyState icon={<Boxes className="h-6 w-6" />} title="No units match" text="Try another status or search." /> :
            <table className="w-full min-w-[760px]">
              <thead className="bg-secondary-bg/60">
                <tr>
                  <th className="th">Chassis number</th>
                  <th className="th">Vehicle</th>
                  <th className="th">Status</th>
                  <th className="th">Client</th>
                  <th className="th text-right">Price</th>
                  <th className="th">Added</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-custom">
                {filteredUnits.map(u => (
                  <tr key={u.id} className="cursor-pointer transition-colors hover:bg-secondary-bg/50" onClick={() => navigate(`/cars/view/${u.vehicle_id}`)}>
                    <td className="td font-mono text-[13px] font-semibold">{u.chassis_number}</td>
                    <td className="td">{u.vehicle_name}</td>
                    <td className="td"><Badge tone={unitTone[u.status]} dot>{u.status}</Badge></td>
                    <td className="td text-text-secondary">{u.client_name || '—'}</td>
                    <td className="td text-right tabular-nums">{inr(u.price)}</td>
                    <td className="td text-text-secondary">{new Date(u.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {view === 'movements' && (
            filteredMoves.length === 0 ? <EmptyState icon={<Boxes className="h-6 w-6" />} title="No stock movements yet" text="Adding, selling or adjusting chassis shows up here." /> :
            <table className="w-full min-w-[760px]">
              <thead className="bg-secondary-bg/60">
                <tr>
                  <th className="th">When</th>
                  <th className="th">Vehicle</th>
                  <th className="th">Change</th>
                  <th className="th">Reason</th>
                  <th className="th">Notes</th>
                  <th className="th">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-custom">
                {filteredMoves.map(m => {
                  const out = /decrease|deleted|sold|sale/i.test(m.action) || m.reason === 'Sale' || m.reason === 'Damage';
                  return (
                    <tr key={m.id} className="hover:bg-secondary-bg/50">
                      <td className="td text-text-secondary">{new Date(m.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                      <td className="td font-medium">{m.vehicle_name}</td>
                      <td className="td">
                        <span className={`inline-flex items-center gap-1 font-semibold ${out ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-600 dark:text-emerald-300'}`}>
                          {out ? <ArrowDownRight className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                          {out ? '−' : '+'}{Math.abs(m.quantity)} · {m.action}
                        </span>
                      </td>
                      <td className="td"><Badge>{m.reason}</Badge></td>
                      <td className="td max-w-[260px] truncate text-text-secondary">{m.notes || '—'}</td>
                      <td className="td text-text-secondary">{m.user_name}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default StockCenter;
