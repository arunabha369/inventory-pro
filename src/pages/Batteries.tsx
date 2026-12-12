import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BatteryCharging, Download, Pencil, Plus, ShieldAlert, ShieldCheck, Trash2, Wrench, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Badge, EmptyState, Field, Modal, PageHeader, SearchInput, StatTile, Tabs, type Tone } from '../components/ui/kit';
import { batteryService, stockService } from '../services/inventoryService';
import { clientService } from '../services/clientService';
import { batteryWarranty, downloadCsv, inr, inrShort } from '../utils/inventory';
import { localDateStr } from '../utils/date';
import { BATTERY_STATUSES, BATTERY_TYPES, type Battery, type BatteryInput, type BatteryStatus, type BatteryType } from '../types/inventory';

type View = 'all' | 'stock' | 'with-customers' | 'ending' | 'claims';

const statusTone: Record<BatteryStatus, Tone> = {
  'In Stock': 'sky',
  Fitted: 'emerald',
  Sold: 'violet',
  'Under Warranty Claim': 'amber',
  Returned: 'slate',
  Scrapped: 'rose'
};

const blank: BatteryInput = {
  serial_number: '', battery_type: 'Lithium-ion', brand: '', model: '', voltage: 48, capacity_ah: 100, cost_price: 0, selling_price: 0,
  status: 'In Stock', chassis_id: null, client_id: null, purchase_date: localDateStr(), fitted_date: null, warranty_months: 24, supplier: '', notes: ''
};

const BatteryForm: React.FC<{ battery: Battery | null; onClose: () => void }> = ({ battery, onClose }) => {
  const qc = useQueryClient();
  const [f, setF] = useState<BatteryInput>(() => (battery ? { ...blank, ...battery } : blank));
  const set = <K extends keyof BatteryInput>(k: K, v: BatteryInput[K]) => setF(prev => ({ ...prev, [k]: v }));

  const { data: clientsRes } = useQuery({ queryKey: ['battery-clients'], queryFn: () => clientService.list({}, 'name_asc', 1, 5000) });
  const { data: units = [] } = useQuery({ queryKey: ['stock-units'], queryFn: stockService.getUnits });
  const clients = clientsRes?.clients || [];
  const needsOwner = f.status === 'Fitted' || f.status === 'Sold';

  const save = useMutation({
    mutationFn: () => {
      const payload: BatteryInput = {
        ...f,
        voltage: f.voltage ? Number(f.voltage) : null,
        capacity_ah: f.capacity_ah ? Number(f.capacity_ah) : null,
        cost_price: Number(f.cost_price) || 0,
        selling_price: Number(f.selling_price) || 0,
        warranty_months: Number(f.warranty_months) || 0,
        chassis_id: f.chassis_id || null,
        client_id: f.client_id || null,
        fitted_date: needsOwner ? f.fitted_date || localDateStr() : f.fitted_date || null
      };
      return battery ? batteryService.update(battery.id, payload) : batteryService.create(payload);
    },
    onSuccess: b => {
      toast.success(battery ? `Battery ${b.serial_number} updated` : `Battery ${b.serial_number} added`);
      qc.invalidateQueries({ queryKey: ['batteries'] });
      onClose();
    },
    onError: (e: Error) =>
      toast.error(e.message.includes('duplicate') ? 'That serial number is already recorded.' : e.message.includes('owner') ? 'Choose the client or vehicle this battery went to.' : e.message)
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.serial_number.trim()) return toast.error('Enter the serial number.');
    if (needsOwner && !f.client_id && !f.chassis_id) return toast.error('Choose the client or vehicle this battery went to.');
    save.mutate();
  };

  const w = batteryWarranty({ fitted_date: f.fitted_date, purchase_date: f.purchase_date, warranty_months: Number(f.warranty_months) || 0 });

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      icon={<BatteryCharging className="h-5 w-5" />}
      title={battery ? `Battery ${battery.serial_number}` : 'Add a battery'}
      subtitle="Track each pack by serial number, who has it and when its warranty ends."
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" type="submit" form="battery-form" isLoading={save.isPending}>{battery ? 'Save changes' : 'Add battery'}</Button>
        </>
      }
    >
      <form id="battery-form" onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Serial number"><input className="field font-mono" value={f.serial_number} onChange={e => set('serial_number', e.target.value.toUpperCase())} autoFocus /></Field>
        <Field label="Chemistry">
          <select className="field" value={f.battery_type} onChange={e => set('battery_type', e.target.value as BatteryType)}>
            {BATTERY_TYPES.map(t => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Brand"><input className="field" value={f.brand || ''} onChange={e => set('brand', e.target.value)} /></Field>
        <Field label="Model"><input className="field" value={f.model || ''} onChange={e => set('model', e.target.value)} /></Field>
        <Field label="Voltage (V)"><input className="field" type="number" min={0} value={f.voltage ?? ''} onChange={e => set('voltage', e.target.value === '' ? null : Number(e.target.value))} /></Field>
        <Field label="Capacity (Ah)"><input className="field" type="number" min={0} value={f.capacity_ah ?? ''} onChange={e => set('capacity_ah', e.target.value === '' ? null : Number(e.target.value))} /></Field>
        <Field label="Cost price (₹)"><input className="field" type="number" min={0} value={f.cost_price} onChange={e => set('cost_price', Number(e.target.value))} /></Field>
        <Field label="Selling price (₹)"><input className="field" type="number" min={0} value={f.selling_price} onChange={e => set('selling_price', Number(e.target.value))} /></Field>

        <div className="sm:col-span-2 border-t border-border-custom pt-4">
          <p className="kpi-label mb-3">Status and owner</p>
          <div className="flex flex-wrap gap-2">
            {BATTERY_STATUSES.map(s => (
              <button key={s} type="button" onClick={() => set('status', s)}
                className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${f.status === s ? 'border-primary-accent bg-primary-soft text-primary-accent' : 'border-border-custom text-text-secondary hover:text-text-primary'}`}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <Field label={needsOwner ? 'Client (required with vehicle or alone)' : 'Client'}>
          <select className="field" value={f.client_id || ''} onChange={e => set('client_id', e.target.value || null)}>
            <option value="">No client</option>
            {clients.map(c => <option key={c.id} value={c.id}>{`${c.first_name} ${c.last_name || ''}`.trim()} · {c.phone}</option>)}
          </select>
        </Field>
        <Field label="Fitted in vehicle (chassis)">
          <select className="field" value={f.chassis_id || ''} onChange={e => set('chassis_id', e.target.value || null)}>
            <option value="">Not fitted</option>
            {units.map(u => <option key={u.id} value={u.id}>{u.chassis_number} · {u.vehicle_name}</option>)}
          </select>
        </Field>
        <Field label="Purchase date"><input className="field" type="date" value={f.purchase_date || ''} onChange={e => set('purchase_date', e.target.value || null)} /></Field>
        <Field label="Fitted / sold on"><input className="field" type="date" value={f.fitted_date || ''} onChange={e => set('fitted_date', e.target.value || null)} /></Field>
        <Field label="Warranty (months)"
          hint={w.endsOn ? `Warranty ${w.state === 'expired' ? 'ended' : 'ends'} on ${new Date(w.endsOn).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : 'Counted from the fitted date, or the purchase date before fitting.'}>
          <input className="field" type="number" min={0} value={f.warranty_months} onChange={e => set('warranty_months', Number(e.target.value))} />
        </Field>
        <Field label="Supplier"><input className="field" value={f.supplier || ''} onChange={e => set('supplier', e.target.value)} /></Field>
        <Field label="Notes" className="sm:col-span-2"><textarea className="field h-20 py-2.5" value={f.notes || ''} onChange={e => set('notes', e.target.value)} /></Field>
      </form>
    </Modal>
  );
};

export const Batteries: React.FC = () => {
  const qc = useQueryClient();
  const [view, setView] = useState<View>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Battery | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Battery | null>(null);

  const { data: batteries = [], isLoading } = useQuery({ queryKey: ['batteries'], queryFn: batteryService.list });

  const remove = useMutation({
    mutationFn: (b: Battery) => batteryService.remove(b.id),
    onSuccess: (_d, b) => { toast.success(`Battery ${b.serial_number} removed`); qc.invalidateQueries({ queryKey: ['batteries'] }); setDeleting(null); },
    onError: (e: Error) => toast.error(e.message)
  });

  const rows = useMemo(() => batteries.map(b => ({ b, w: batteryWarranty(b) })), [batteries]);
  const withCustomers = rows.filter(r => r.b.status === 'Fitted' || r.b.status === 'Sold');
  const ending = withCustomers.filter(r => r.w.state === 'ending');
  const claims = rows.filter(r => r.b.status === 'Under Warranty Claim');
  const inStock = rows.filter(r => r.b.status === 'In Stock');

  const base = view === 'stock' ? inStock : view === 'with-customers' ? withCustomers : view === 'ending' ? ending : view === 'claims' ? claims : rows;
  const q = search.trim().toLowerCase();
  const shown = base.filter(({ b }) => !q || `${b.serial_number} ${b.brand || ''} ${b.model || ''} ${b.client_name || ''} ${b.chassis_number || ''}`.toLowerCase().includes(q));

  const exportCsv = () =>
    downloadCsv('batteries.csv', ['Serial', 'Type', 'Brand', 'Model', 'Voltage', 'Ah', 'Status', 'Client', 'Chassis', 'Purchased', 'Fitted', 'Warranty ends', 'Cost (INR)', 'Price (INR)'],
      shown.map(({ b, w }) => [b.serial_number, b.battery_type, b.brand, b.model, b.voltage, b.capacity_ah, b.status, b.client_name, b.chassis_number, b.purchase_date, b.fitted_date, w.endsOn, b.cost_price, b.selling_price]));

  const warrantyCell = (w: ReturnType<typeof batteryWarranty>) => {
    if (!w.endsOn) return <span className="text-text-secondary">—</span>;
    const date = new Date(w.endsOn).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    if (w.state === 'expired') return <span className="text-text-secondary">Ended {date}</span>;
    if (w.state === 'ending') return <span className="inline-flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-300"><ShieldAlert className="h-4 w-4" />{date} · {w.daysLeft}d left</span>;
    return <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-500" />{date}</span>;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventory"
        title="Battery Tracking"
        subtitle="Every pack by serial number, which vehicle it powers and when its warranty ends."
        actions={
          <>
            <Button variant="secondary" size="sm" leftIcon={<Download className="h-4 w-4" />} onClick={exportCsv}>Export CSV</Button>
            <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add battery</Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="In stock" value={inStock.length} icon={<BatteryCharging className="h-5 w-5" />} tone="sky"
          hint={`${inrShort(inStock.reduce((a, r) => a + r.b.cost_price, 0))} at cost`} onClick={() => setView('stock')} />
        <StatTile label="With customers" value={withCustomers.length} icon={<Zap className="h-5 w-5" />} tone="emerald" hint="Fitted or sold" onClick={() => setView('with-customers')} />
        <StatTile label="Warranty ending soon" value={ending.length} icon={<ShieldAlert className="h-5 w-5" />} tone={ending.length ? 'amber' : 'emerald'}
          hint="Within the next 30 days" onClick={() => setView('ending')} />
        <StatTile label="Open warranty claims" value={claims.length} icon={<Wrench className="h-5 w-5" />} tone={claims.length ? 'rose' : 'slate'} hint="Batteries sent back to supplier" onClick={() => setView('claims')} />
      </div>

      <div className="surface overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border-custom p-4 lg:flex-row lg:items-center lg:justify-between">
          <Tabs<View> value={view} onChange={setView} items={[
            { value: 'all', label: 'All', count: rows.length },
            { value: 'stock', label: 'In stock', count: inStock.length },
            { value: 'with-customers', label: 'With customers', count: withCustomers.length },
            { value: 'ending', label: 'Warranty ending', count: ending.length },
            { value: 'claims', label: 'Claims', count: claims.length }
          ]} />
          <SearchInput value={search} onChange={setSearch} placeholder="Serial, brand, client or chassis" className="lg:w-72" />
        </div>
        <div className="overflow-x-auto">
          {isLoading ? <div className="p-10 text-center text-sm text-text-secondary">Loading batteries...</div> :
            shown.length === 0 ? (
              <EmptyState icon={<BatteryCharging className="h-6 w-6" />} title="No batteries here" text="Add battery packs as they arrive, then fit them to vehicles."
                action={<Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add battery</Button>} />
            ) : (
              <table className="w-full min-w-[960px]">
                <thead className="bg-secondary-bg/60">
                  <tr>
                    <th className="th">Serial number</th>
                    <th className="th">Battery</th>
                    <th className="th">Status</th>
                    <th className="th">With</th>
                    <th className="th">Warranty</th>
                    <th className="th text-right">Price</th>
                    <th className="th text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-custom">
                  {shown.map(({ b, w }) => (
                    <tr key={b.id} className="transition-colors hover:bg-secondary-bg/50">
                      <td className="td font-mono text-[13px] font-semibold">{b.serial_number}</td>
                      <td className="td">
                        <p className="font-medium">{[b.brand, b.model].filter(Boolean).join(' ') || 'Battery pack'}</p>
                        <p className="text-xs text-text-secondary">{[b.voltage && `${b.voltage}V`, b.capacity_ah && `${b.capacity_ah}Ah`, b.battery_type].filter(Boolean).join(' · ')}</p>
                      </td>
                      <td className="td"><Badge tone={statusTone[b.status]} dot>{b.status}</Badge></td>
                      <td className="td">
                        {b.client_name || b.chassis_number ? (
                          <>
                            <p className="font-medium">{b.client_name || '—'}</p>
                            {b.chassis_number && <p className="font-mono text-[11px] text-text-secondary">{b.chassis_number}</p>}
                          </>
                        ) : <span className="text-text-secondary">On the shelf</span>}
                      </td>
                      <td className="td">{warrantyCell(w)}</td>
                      <td className="td text-right tabular-nums">{inr(b.selling_price)}</td>
                      <td className="td">
                        <div className="flex justify-end gap-1">
                          <button title="Edit" onClick={() => setEditing(b)} className="cursor-pointer rounded-lg p-2 text-text-secondary hover:bg-secondary-bg hover:text-text-primary"><Pencil className="h-4 w-4" /></button>
                          <button title="Remove" onClick={() => setDeleting(b)} className="cursor-pointer rounded-lg p-2 text-text-secondary hover:bg-secondary-bg hover:text-rose-500"><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </div>
      </div>

      {editing && <BatteryForm key={editing === 'new' ? 'new' : editing.id} battery={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => { if (deleting) remove.mutate(deleting); }}
        title="Remove this battery?"
        message={deleting ? `Battery ${deleting.serial_number} will be deleted from the records. This cannot be undone.` : ''}
        confirmText="Remove"
        variant="danger"
        isLoading={remove.isPending}
      />
    </div>
  );
};

export default Batteries;
