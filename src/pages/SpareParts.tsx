import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Archive, ArrowDownToLine, ArrowUpFromLine, Cog, Download, History, IndianRupee, Pencil, Plus, Tags } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../components/ui/Button';
import { Badge, EmptyState, Field, Meter, Modal, PageHeader, SearchInput, StatTile, Tabs } from '../components/ui/kit';
import { partService } from '../services/inventoryService';
import { downloadCsv, inr, inrShort, stockHealth } from '../utils/inventory';
import { PART_CATEGORIES, STOCK_IN_TYPES, STOCK_OUT_TYPES, type Part, type PartCategory, type PartInput, type PartMovementType } from '../types/inventory';

type View = 'catalogue' | 'low' | 'history';

const emptyPart: PartInput & { opening: string } = {
  sku: '', name: '', category: 'Spare Part', unit: 'pcs', compatible_models: '', cost_price: 0, selling_price: 0,
  reorder_level: 5, location: '', supplier: '', notes: '', opening: '0'
};

const PartFormModal: React.FC<{ part: Part | null; open: boolean; onClose: () => void }> = ({ part, open, onClose }) => {
  const qc = useQueryClient();
  const [form, setForm] = useState(() => (part ? { ...part, opening: '0' } : emptyPart));
  const set = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }));

  const save = useMutation({
    mutationFn: async () => {
      const input: PartInput = {
        sku: form.sku, name: form.name, category: form.category as PartCategory, unit: form.unit || 'pcs',
        compatible_models: form.compatible_models, cost_price: Number(form.cost_price) || 0, selling_price: Number(form.selling_price) || 0,
        reorder_level: Number(form.reorder_level) || 0, location: form.location, supplier: form.supplier, notes: form.notes
      };
      return part ? partService.update(part.id, input) : partService.create(input, Number(form.opening) || 0);
    },
    onSuccess: p => {
      toast.success(part ? `${p.name} updated` : `${p.name} added to the catalogue`);
      qc.invalidateQueries({ queryKey: ['parts'] });
      qc.invalidateQueries({ queryKey: ['part-movements'] });
      qc.invalidateQueries({ queryKey: ['business-report'] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message.includes('duplicate') ? 'That SKU is already in the catalogue.' : e.message)
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.sku.trim() || !form.name.trim()) return toast.error('SKU and name are required.');
    save.mutate();
  };

  const margin = Number(form.selling_price) - Number(form.cost_price);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      icon={<Cog className="h-5 w-5" />}
      title={part ? `Edit ${part.name}` : 'Add a spare part'}
      subtitle={part ? 'Quantity changes only through stock in and stock out, so the history stays complete.' : 'Opening stock is recorded as the first movement.'}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" type="submit" form="part-form" isLoading={save.isPending}>{part ? 'Save changes' : 'Add part'}</Button>
        </>
      }
    >
      <form id="part-form" onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="SKU / part code"><input className="field" value={form.sku} onChange={e => set('sku', e.target.value.toUpperCase())} placeholder="BRK-SHOE-01" autoFocus /></Field>
        <Field label="Name"><input className="field" value={form.name} onChange={e => set('name', e.target.value)} placeholder="Brake shoe set" /></Field>
        <Field label="Category">
          <select className="field" value={form.category} onChange={e => set('category', e.target.value)}>
            {PART_CATEGORIES.map(c => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Unit"><input className="field" value={form.unit} onChange={e => set('unit', e.target.value)} placeholder="pcs, set, litre" /></Field>
        <Field label="Cost price (₹)"><input className="field" type="number" min={0} step="0.01" value={form.cost_price} onChange={e => set('cost_price', e.target.value)} /></Field>
        <Field label="Selling price (₹)" hint={margin ? `Margin ${inr(margin)} per ${form.unit || 'unit'}` : undefined}>
          <input className="field" type="number" min={0} step="0.01" value={form.selling_price} onChange={e => set('selling_price', e.target.value)} />
        </Field>
        {!part && <Field label="Opening stock"><input className="field" type="number" min={0} value={form.opening} onChange={e => set('opening', e.target.value)} /></Field>}
        <Field label="Reorder level" hint="You get a low-stock alert at or below this."><input className="field" type="number" min={0} value={form.reorder_level} onChange={e => set('reorder_level', e.target.value)} /></Field>
        <Field label="Fits models"><input className="field" value={form.compatible_models || ''} onChange={e => set('compatible_models', e.target.value)} placeholder="City Pro, Cargo Max" /></Field>
        <Field label="Shelf / location"><input className="field" value={form.location || ''} onChange={e => set('location', e.target.value)} placeholder="Rack B2" /></Field>
        <Field label="Supplier" className="sm:col-span-2"><input className="field" value={form.supplier || ''} onChange={e => set('supplier', e.target.value)} /></Field>
        <Field label="Notes" className="sm:col-span-2"><textarea className="field h-20 py-2.5" value={form.notes || ''} onChange={e => set('notes', e.target.value)} /></Field>
      </form>
    </Modal>
  );
};

const MoveModal: React.FC<{ part: Part; direction: 'in' | 'out'; onClose: () => void }> = ({ part, direction, onClose }) => {
  const qc = useQueryClient();
  const types = direction === 'in' ? [...STOCK_IN_TYPES, 'Adjustment' as PartMovementType] : STOCK_OUT_TYPES;
  const [type, setType] = useState<PartMovementType>(types[0]);
  const [qty, setQty] = useState('1');
  const [cost, setCost] = useState(String(part.cost_price || ''));
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');

  const n = Math.round(Number(qty) || 0);
  const after = type === 'Adjustment' ? part.quantity + n : direction === 'in' ? part.quantity + Math.abs(n) : part.quantity - Math.abs(n);

  const move = useMutation({
    mutationFn: () => partService.move(part.id, type, type === 'Adjustment' ? n : Math.abs(n), {
      unitCost: type === 'Purchase' && cost !== '' ? Number(cost) : null, reference, notes
    }),
    onSuccess: p => {
      toast.success(`${p.name}: ${p.quantity} ${p.unit} in stock`);
      qc.invalidateQueries({ queryKey: ['parts'] });
      qc.invalidateQueries({ queryKey: ['part-movements'] });
      qc.invalidateQueries({ queryKey: ['business-report'] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message)
  });

  return (
    <Modal
      open
      onClose={onClose}
      icon={direction === 'in' ? <ArrowDownToLine className="h-5 w-5" /> : <ArrowUpFromLine className="h-5 w-5" />}
      title={direction === 'in' ? `Stock in: ${part.name}` : `Stock out: ${part.name}`}
      subtitle={`${part.quantity} ${part.unit} on hand now`}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" isLoading={move.isPending} disabled={!n || after < 0} onClick={() => move.mutate()}>
            {direction === 'in' ? 'Add to stock' : 'Take from stock'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {types.map(t => (
            <button key={t} type="button" onClick={() => setType(t)}
              className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${type === t ? 'border-primary-accent bg-primary-soft text-primary-accent' : 'border-border-custom text-text-secondary hover:text-text-primary'}`}>
              {t}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label={type === 'Adjustment' ? 'Change (+ or −)' : `Quantity (${part.unit})`}>
            <input className="field" type="number" value={qty} onChange={e => setQty(e.target.value)} autoFocus />
          </Field>
          {type === 'Purchase' ? (
            <Field label="Unit cost (₹)" hint="Updates the part's cost price."><input className="field" type="number" min={0} step="0.01" value={cost} onChange={e => setCost(e.target.value)} /></Field>
          ) : (
            <Field label="Reference"><input className="field" value={reference} onChange={e => setReference(e.target.value)} placeholder="Bill or job no." /></Field>
          )}
        </div>
        {type === 'Purchase' && <Field label="Reference"><input className="field" value={reference} onChange={e => setReference(e.target.value)} placeholder="Supplier invoice no." /></Field>}
        <Field label="Notes"><input className="field" value={notes} onChange={e => setNotes(e.target.value)} /></Field>
        <div className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm ${after < 0 ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300' : 'bg-secondary-bg text-text-secondary'}`}>
          <span>{after < 0 ? 'Not enough stock for this' : 'Stock after this'}</span>
          <span className="font-display text-lg font-bold text-text-primary">{after} {part.unit}</span>
        </div>
      </div>
    </Modal>
  );
};

export const SpareParts: React.FC = () => {
  const qc = useQueryClient();
  const [view, setView] = useState<View>('catalogue');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | PartCategory>('All');
  const [editing, setEditing] = useState<Part | null | 'new'>(null);
  const [moving, setMoving] = useState<{ part: Part; direction: 'in' | 'out' } | null>(null);

  const { data: parts = [], isLoading } = useQuery({ queryKey: ['parts'], queryFn: () => partService.list() });
  const { data: movements = [] } = useQuery({ queryKey: ['part-movements'], queryFn: () => partService.movements(), enabled: view === 'history' });

  const archive = useMutation({
    mutationFn: (p: Part) => partService.archive(p.id, true),
    onSuccess: (_d, p) => { toast.success(`${p.name} archived`); qc.invalidateQueries({ queryKey: ['parts'] }); },
    onError: (e: Error) => toast.error(e.message)
  });

  const stats = useMemo(() => ({
    skus: parts.length,
    units: parts.reduce((a, p) => a + p.quantity, 0),
    cost: parts.reduce((a, p) => a + p.quantity * p.cost_price, 0),
    retail: parts.reduce((a, p) => a + p.quantity * p.selling_price, 0),
    low: parts.filter(p => p.quantity <= p.reorder_level)
  }), [parts]);

  const q = search.trim().toLowerCase();
  const shown = (view === 'low' ? stats.low : parts).filter(p =>
    (category === 'All' || p.category === category) &&
    (!q || `${p.sku} ${p.name} ${p.compatible_models || ''} ${p.supplier || ''}`.toLowerCase().includes(q))
  );
  const shownMoves = movements.filter(m => !q || `${m.part_name} ${m.part_sku} ${m.reference || ''} ${m.movement_type}`.toLowerCase().includes(q));

  const exportCsv = () => {
    if (view === 'history') {
      downloadCsv('part-movements.csv', ['Date', 'SKU', 'Part', 'Type', 'Change', 'Balance', 'Unit cost', 'Reference', 'Notes'],
        shownMoves.map(m => [m.created_at.slice(0, 10), m.part_sku, m.part_name, m.movement_type, m.quantity_change, m.balance_after, m.unit_cost, m.reference, m.notes]));
    } else {
      downloadCsv('spare-parts.csv', ['SKU', 'Name', 'Category', 'Qty', 'Unit', 'Reorder level', 'Cost (INR)', 'Selling (INR)', 'Stock value at cost', 'Location', 'Supplier'],
        shown.map(p => [p.sku, p.name, p.category, p.quantity, p.unit, p.reorder_level, p.cost_price, p.selling_price, p.quantity * p.cost_price, p.location, p.supplier]));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventory"
        title="Spare Parts & Accessories"
        subtitle="Catalogue, stock in and out, and alerts before a part runs out."
        actions={
          <>
            <Button variant="secondary" size="sm" leftIcon={<Download className="h-4 w-4" />} onClick={exportCsv}>Export CSV</Button>
            <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add part</Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Parts in catalogue" value={stats.skus} icon={<Tags className="h-5 w-5" />} tone="violet" hint={`${stats.units.toLocaleString('en-IN')} units on the shelves`} />
        <StatTile label="Stock value at cost" value={inrShort(stats.cost)} icon={<IndianRupee className="h-5 w-5" />} tone="sky" hint={`${inrShort(stats.retail)} at selling price`} />
        <StatTile label="Potential margin" value={inrShort(stats.retail - stats.cost)} icon={<IndianRupee className="h-5 w-5" />} tone="emerald" hint="If everything on hand sells" />
        <StatTile label="Low or out of stock" value={stats.low.length} icon={<AlertTriangle className="h-5 w-5" />} tone={stats.low.length ? 'amber' : 'emerald'}
          hint={stats.low.length ? 'Open the Low stock tab' : 'Nothing to reorder'} onClick={() => setView('low')} />
      </div>

      <div className="surface overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border-custom p-4 lg:flex-row lg:items-center lg:justify-between">
          <Tabs<View> value={view} onChange={setView} items={[
            { value: 'catalogue', label: 'Catalogue', count: parts.length },
            { value: 'low', label: 'Low stock', count: stats.low.length },
            { value: 'history', label: 'Movement history' }
          ]} />
          <div className="flex flex-col gap-2 sm:flex-row">
            {view !== 'history' && (
              <select className="field h-10 sm:w-44" value={category} onChange={e => setCategory(e.target.value as 'All' | PartCategory)} aria-label="Category">
                <option value="All">All categories</option>
                {PART_CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
            )}
            <SearchInput value={search} onChange={setSearch} placeholder="SKU, name, model or supplier" className="sm:w-72" />
          </div>
        </div>

        <div className="overflow-x-auto">
          {view !== 'history' ? (
            isLoading ? <div className="p-10 text-center text-sm text-text-secondary">Loading parts...</div> :
            shown.length === 0 ? (
              <EmptyState icon={<Cog className="h-6 w-6" />} title={view === 'low' ? 'Nothing is running low' : 'No parts yet'}
                text={view === 'low' ? 'Every part is above its reorder level.' : 'Add brake shoes, tyres, chargers and more to track them here.'}
                action={view !== 'low' && <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add part</Button>} />
            ) : (
              <table className="w-full min-w-[980px]">
                <thead className="bg-secondary-bg/60">
                  <tr>
                    <th className="th">Part</th>
                    <th className="th">Category</th>
                    <th className="th">On hand</th>
                    <th className="th text-right">Cost</th>
                    <th className="th text-right">Price</th>
                    <th className="th text-right">Value</th>
                    <th className="th">Location</th>
                    <th className="th text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-custom">
                  {shown.map(p => {
                    const h = stockHealth(p.quantity, p.reorder_level);
                    return (
                      <tr key={p.id} className="transition-colors hover:bg-secondary-bg/50">
                        <td className="td">
                          <p className="font-semibold">{p.name}</p>
                          <p className="font-mono text-[11px] text-text-secondary">{p.sku}{p.compatible_models ? ` · fits ${p.compatible_models}` : ''}</p>
                        </td>
                        <td className="td"><Badge tone="violet">{p.category}</Badge></td>
                        <td className="td w-52">
                          <div className="flex items-center gap-3">
                            <span className={`w-16 font-semibold tabular-nums ${h === 'out' ? 'text-rose-600 dark:text-rose-300' : h === 'low' ? 'text-amber-600 dark:text-amber-300' : ''}`}>{p.quantity} {p.unit}</span>
                            <Meter value={p.quantity} max={Math.max(p.reorder_level * 3, p.quantity, 1)} tone={h === 'out' ? 'rose' : h === 'low' ? 'amber' : 'emerald'} />
                          </div>
                        </td>
                        <td className="td text-right tabular-nums text-text-secondary">{inr(p.cost_price)}</td>
                        <td className="td text-right tabular-nums">{inr(p.selling_price)}</td>
                        <td className="td text-right font-semibold tabular-nums">{inr(p.quantity * p.cost_price)}</td>
                        <td className="td text-text-secondary">{p.location || '—'}</td>
                        <td className="td">
                          <div className="flex justify-end gap-1.5">
                            <Button variant="secondary" size="sm" className="h-8 px-2.5" leftIcon={<ArrowDownToLine className="h-3.5 w-3.5" />} onClick={() => setMoving({ part: p, direction: 'in' })}>In</Button>
                            <Button variant="secondary" size="sm" className="h-8 px-2.5" leftIcon={<ArrowUpFromLine className="h-3.5 w-3.5" />} onClick={() => setMoving({ part: p, direction: 'out' })} disabled={p.quantity === 0}>Out</Button>
                            <button title="Edit" onClick={() => setEditing(p)} className="cursor-pointer rounded-lg p-2 text-text-secondary hover:bg-secondary-bg hover:text-text-primary"><Pencil className="h-4 w-4" /></button>
                            <button title="Archive" onClick={() => archive.mutate(p)} className="cursor-pointer rounded-lg p-2 text-text-secondary hover:bg-secondary-bg hover:text-rose-500"><Archive className="h-4 w-4" /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          ) : shownMoves.length === 0 ? (
            <EmptyState icon={<History className="h-6 w-6" />} title="No movements yet" text="Stock in and stock out entries appear here." />
          ) : (
            <table className="w-full min-w-[880px]">
              <thead className="bg-secondary-bg/60">
                <tr>
                  <th className="th">When</th>
                  <th className="th">Part</th>
                  <th className="th">Type</th>
                  <th className="th text-right">Change</th>
                  <th className="th text-right">Balance</th>
                  <th className="th">Reference</th>
                  <th className="th">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-custom">
                {shownMoves.map(m => (
                  <tr key={m.id} className="hover:bg-secondary-bg/50">
                    <td className="td text-text-secondary">{new Date(m.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                    <td className="td"><p className="font-medium">{m.part_name}</p><p className="font-mono text-[11px] text-text-secondary">{m.part_sku}</p></td>
                    <td className="td"><Badge tone={m.quantity_change > 0 ? 'emerald' : 'rose'}>{m.movement_type}</Badge></td>
                    <td className={`td text-right font-semibold tabular-nums ${m.quantity_change > 0 ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}`}>{m.quantity_change > 0 ? '+' : '−'}{Math.abs(m.quantity_change)}</td>
                    <td className="td text-right tabular-nums">{m.balance_after} {m.part_unit}</td>
                    <td className="td text-text-secondary">{m.reference || '—'}</td>
                    <td className="td max-w-[240px] truncate text-text-secondary">{m.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {editing && <PartFormModal key={editing === 'new' ? 'new' : editing.id} part={editing === 'new' ? null : editing} open onClose={() => setEditing(null)} />}
      {moving && <MoveModal part={moving.part} direction={moving.direction} onClose={() => setMoving(null)} />}
    </div>
  );
};

export default SpareParts;
