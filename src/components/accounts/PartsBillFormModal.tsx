import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Wrench, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { clientService } from '../../services/clientService';
import { partsBillService } from '../../services/partsBillService';
import { Button } from '../ui/Button';
import { Card, CardHeader, CardContent } from '../ui/Card';
import { localDateStr } from '../../utils/date';
import { roundMoney } from '../../utils/money';
import { invalidatePartsBills } from '../../utils/invalidateQueries';
import type { Client, PartsBill, PartsBillPayment, PartsBillType, PartsPaymentMethod } from '../../types';

interface PartsBillFormModalProps {
  /** Bills this client directly. Without it, the user picks a client or enters a walk-in customer. */
  client?: Client;
  onClose: () => void;
  onCreated: (bill: PartsBill, payment: PartsBillPayment | null) => void;
}

const BILL_TYPES: PartsBillType[] = ['Parts', 'Repair', 'Parts & Repair', 'Other'];
const PAYMENT_METHODS: PartsPaymentMethod[] = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other'];

const inputClass = 'w-full h-10 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl px-3 text-xs text-text-primary outline-none transition-all';
const labelClass = 'text-[11px] font-bold text-text-secondary uppercase tracking-wider block';

const clientName = (c: Client) => `${c.first_name} ${c.last_name || ''}`.trim();

export const PartsBillFormModal: React.FC<PartsBillFormModalProps> = ({ client, onClose, onCreated }) => {
  const queryClient = useQueryClient();

  const [customerMode, setCustomerMode] = useState<'client' | 'walkin'>('client');
  const [clientSearch, setClientSearch] = useState('');
  const [selectedClientId, setSelectedClientId] = useState(client?.id || '');
  const [walkinName, setWalkinName] = useState('');
  const [walkinPhone, setWalkinPhone] = useState('');
  const [billType, setBillType] = useState<PartsBillType>('Parts');
  const [billDate, setBillDate] = useState(localDateStr());
  const [vehicleDetails, setVehicleDetails] = useState(client?.chassis_number || '');
  const [items, setItems] = useState([{ description: '', quantity: '1', unit_price: '' }]);
  const [discount, setDiscount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [paidNow, setPaidNow] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PartsPaymentMethod>('Cash');
  const [transactionRef, setTransactionRef] = useState('');

  const { data: clientsRes } = useQuery({
    queryKey: ['parts-bill-clients'],
    queryFn: () => clientService.list({}, 'name_asc', 1, 5000),
    enabled: !client
  });

  const clients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    const all = clientsRes?.clients || [];
    if (!q) return all;
    return all.filter(c =>
      clientName(c).toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      c.id === selectedClientId
    );
  }, [clientsRes, clientSearch, selectedClientId]);

  const selectedClient = client || (clientsRes?.clients || []).find(c => c.id === selectedClientId);

  const total = roundMoney(items.reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.unit_price) || 0), 0));
  const finalAmount = Math.max(0, roundMoney(total - (Number(discount) || 0)));
  const balance = Math.max(0, roundMoney(finalAmount - (Number(paidNow) || 0)));

  const setItem = (index: number, field: 'description' | 'quantity' | 'unit_price', value: string) => {
    setItems(prev => prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  };

  const handleClientChange = (id: string) => {
    setSelectedClientId(id);
    const picked = (clientsRes?.clients || []).find(c => c.id === id);
    setVehicleDetails(picked?.chassis_number || '');
  };

  const createMutation = useMutation({
    mutationFn: () => {
      const isWalkin = !client && customerMode === 'walkin';
      if (!isWalkin && !selectedClient) {
        throw new Error('Please select a client, or choose Walk-in Customer.');
      }
      return partsBillService.create({
        client_id: isWalkin ? null : selectedClient!.id,
        customer_name: isWalkin ? walkinName : clientName(selectedClient!),
        customer_phone: isWalkin ? walkinPhone : selectedClient!.phone,
        bill_type: billType,
        bill_date: billDate,
        vehicle_details: vehicleDetails,
        items: items.map(i => ({
          description: i.description,
          quantity: Number(i.quantity),
          unit_price: Number(i.unit_price)
        })),
        discount_amount: Number(discount) || 0,
        due_date: dueDate || null,
        notes,
        initial_payment: Number(paidNow) > 0
          ? { amount: Number(paidNow), payment_method: paymentMethod, payment_date: billDate, transaction_reference: transactionRef }
          : null
      });
    },
    onSuccess: ({ bill, payment }) => {
      toast.success(`Bill ${bill.bill_number} created`);
      invalidatePartsBills(queryClient);
      onCreated(bill, payment);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to create bill');
    }
  });

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
      <Card className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-card-bg border border-border-custom shadow-2xl overflow-hidden">
        <CardHeader className="p-4 border-b border-border-custom flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
              <Wrench className="h-4 w-4 text-primary-accent" /> New Parts / Repair Bill
            </h3>
            <p className="text-[11px] text-text-secondary">Charge a customer for parts or repair work and record what they paid.</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </CardHeader>

        <form
          className="flex flex-col min-h-0"
          onSubmit={e => {
            e.preventDefault();
            createMutation.mutate();
          }}
        >
          <CardContent className="p-5 space-y-5 text-xs overflow-y-auto">
            {/* Customer */}
            {client ? (
              <div className="p-3 bg-secondary-bg border border-border-custom rounded-xl">
                <span className="text-[10px] text-text-secondary block">Billing to</span>
                <span className="font-bold text-text-primary text-sm">{clientName(client)}</span>
                <span className="text-text-secondary ml-2">{client.phone}</span>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex gap-2">
                  {(['client', 'walkin'] as const).map(mode => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setCustomerMode(mode)}
                      className={`flex-1 h-10 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        customerMode === mode
                          ? 'bg-primary-accent text-white border-primary-accent'
                          : 'bg-secondary-bg text-text-secondary border-border-custom hover:text-text-primary'
                      }`}
                    >
                      {mode === 'client' ? 'Existing Client' : 'Walk-in Customer'}
                    </button>
                  ))}
                </div>

                {customerMode === 'client' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label htmlFor="parts-client-search" className={labelClass}>Find Client</label>
                      <input
                        id="parts-client-search"
                        type="text"
                        value={clientSearch}
                        onChange={e => setClientSearch(e.target.value)}
                        placeholder="Name or phone..."
                        className={inputClass}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="parts-client" className={labelClass}>Client *</label>
                      <select
                        id="parts-client"
                        value={selectedClientId}
                        onChange={e => handleClientChange(e.target.value)}
                        className={`${inputClass} cursor-pointer`}
                      >
                        <option value="">Select client</option>
                        {clients.map(c => (
                          <option key={c.id} value={c.id}>{clientName(c)} • {c.phone}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label htmlFor="parts-walkin-name" className={labelClass}>Customer Name *</label>
                      <input
                        id="parts-walkin-name"
                        type="text"
                        value={walkinName}
                        onChange={e => setWalkinName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="parts-walkin-phone" className={labelClass}>Phone</label>
                      <input
                        id="parts-walkin-phone"
                        type="tel"
                        value={walkinPhone}
                        onChange={e => setWalkinPhone(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Bill details */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="parts-type" className={labelClass}>Type</label>
                <select
                  id="parts-type"
                  value={billType}
                  onChange={e => setBillType(e.target.value as PartsBillType)}
                  className={`${inputClass} cursor-pointer`}
                >
                  {BILL_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="parts-date" className={labelClass}>Date *</label>
                <input
                  id="parts-date"
                  type="date"
                  required
                  value={billDate}
                  onChange={e => setBillDate(e.target.value)}
                  className={`${inputClass} cursor-pointer`}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="parts-vehicle" className={labelClass}>Vehicle</label>
                <input
                  id="parts-vehicle"
                  type="text"
                  value={vehicleDetails}
                  onChange={e => setVehicleDetails(e.target.value)}
                  placeholder="Reg. or chassis no."
                  className={inputClass}
                />
              </div>
            </div>

            {/* Items */}
            <div className="space-y-2">
              <span className={labelClass}>Parts & Services *</span>
              {items.map((item, index) => (
                <div key={index} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    aria-label={`Item ${index + 1} description`}
                    value={item.description}
                    onChange={e => setItem(index, 'description', e.target.value)}
                    placeholder="e.g. Front glass"
                    className={`${inputClass} col-span-12 sm:col-span-6`}
                  />
                  <input
                    type="number"
                    aria-label={`Item ${index + 1} quantity`}
                    min="0.01"
                    step="any"
                    value={item.quantity}
                    onChange={e => setItem(index, 'quantity', e.target.value)}
                    placeholder="Qty"
                    className={`${inputClass} col-span-3 sm:col-span-2`}
                  />
                  <input
                    type="number"
                    aria-label={`Item ${index + 1} price`}
                    min="0"
                    step="0.01"
                    value={item.unit_price}
                    onChange={e => setItem(index, 'unit_price', e.target.value)}
                    placeholder="Price ₹"
                    className={`${inputClass} col-span-7 sm:col-span-3`}
                  />
                  <button
                    type="button"
                    aria-label={`Remove item ${index + 1}`}
                    disabled={items.length === 1}
                    onClick={() => setItems(prev => prev.filter((_, i) => i !== index))}
                    className="col-span-2 sm:col-span-1 h-10 flex items-center justify-center text-text-secondary hover:text-rose-400 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setItems(prev => [...prev, { description: '', quantity: '1', unit_price: '' }])}
                className="text-[11px] font-bold text-primary-accent flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add another item
              </button>
            </div>

            {/* Discount, due date, notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="parts-discount" className={labelClass}>Discount (₹)</label>
                <input
                  id="parts-discount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={discount}
                  onChange={e => setDiscount(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="parts-due" className={labelClass}>Payment Due Date</label>
                <input
                  id="parts-due"
                  type="date"
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                  className={`${inputClass} cursor-pointer`}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="parts-notes" className={labelClass}>Notes</label>
              <textarea
                id="parts-notes"
                rows={2}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                className="w-full bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl p-3 text-xs text-text-primary outline-none transition-all resize-none"
              />
            </div>

            {/* Payment now */}
            <div className="p-4 bg-secondary-bg border border-border-custom rounded-xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className={labelClass}>Payment Received Now</span>
                <button
                  type="button"
                  onClick={() => setPaidNow(String(finalAmount))}
                  className="text-[11px] font-bold text-emerald-400 cursor-pointer"
                >
                  Paid in full
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="number"
                  aria-label="Payment received now"
                  min="0"
                  step="0.01"
                  value={paidNow}
                  onChange={e => setPaidNow(e.target.value)}
                  placeholder="₹0 if paying later"
                  className={inputClass}
                />
                <select
                  aria-label="Payment method"
                  value={paymentMethod}
                  onChange={e => setPaymentMethod(e.target.value as PartsPaymentMethod)}
                  className={`${inputClass} cursor-pointer`}
                >
                  {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
                <input
                  type="text"
                  aria-label="Transaction reference"
                  value={transactionRef}
                  onChange={e => setTransactionRef(e.target.value)}
                  placeholder="UTR / Cheque no."
                  className={inputClass}
                />
              </div>
            </div>

            {/* Totals */}
            <div className="grid grid-cols-3 gap-2 text-center p-3 bg-secondary-bg border border-border-custom rounded-xl">
              <div>
                <span className="text-[10px] text-text-secondary block">Items Total</span>
                <span className="font-bold text-text-primary">₹{total.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="text-[10px] text-text-secondary block">Bill Total</span>
                <span className="font-extrabold text-text-primary">₹{finalAmount.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="text-[10px] text-text-secondary block">Balance Due</span>
                <span className={`font-extrabold ${balance > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>₹{balance.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </CardContent>

          <div className="p-4 bg-secondary-bg/50 border-t border-border-custom flex justify-end gap-2 shrink-0">
            <Button type="button" variant="secondary" size="sm" onClick={onClose} className="font-bold text-xs cursor-pointer">
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={createMutation.isPending} className="font-bold text-xs cursor-pointer">
              {Number(paidNow) > 0 ? 'Save Bill & Create Slip' : 'Save Bill'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default PartsBillFormModal;
