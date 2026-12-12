import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, Ban, CreditCard, FileText, Loader2, Printer, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { partsBillService } from '../services/partsBillService';
import { settingsService } from '../services/settingsService';
import { PartsSlipModal } from '../components/accounts/PartsSlipModal';
import { PartsBillStatusBadge } from '../components/accounts/PartsBillStatusBadge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader, CardContent } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { localDateStr } from '../utils/date';
import { invalidatePartsBills } from '../utils/invalidateQueries';
import type { PartsBillPayment, PartsPaymentMethod } from '../types';

const inr = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;
const formatDate = (date: string) =>
  new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const inputClass = 'w-full h-11 bg-secondary-bg border border-border-custom focus:border-emerald-500 rounded-xl px-3 text-xs text-text-primary outline-none transition-all';
const labelClass = 'text-[11px] font-bold text-text-secondary uppercase tracking-wider block';

export const PartsBillDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [isBillSlipOpen, setIsBillSlipOpen] = useState(false);
  const [slipPayment, setSlipPayment] = useState<PartsBillPayment | null>(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<PartsBillPayment | null>(null);

  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(localDateStr());
  const [paymentMethod, setPaymentMethod] = useState<PartsPaymentMethod>('Cash');
  const [transactionRef, setTransactionRef] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');

  const { data: businessSettings } = useQuery({
    queryKey: ['business-settings'],
    queryFn: () => settingsService.getBusinessSettings()
  });

  const { data: bill, isLoading, isError } = useQuery({
    queryKey: ['parts-bill', id],
    queryFn: () => partsBillService.get(id!),
    enabled: Boolean(id)
  });

  const openPaymentForm = () => {
    setAmount(bill ? String(bill.remaining_balance) : '');
    setPaymentDate(localDateStr());
    setPaymentMethod('Cash');
    setTransactionRef('');
    setPaymentNotes('');
    setIsPaymentOpen(true);
  };

  // Links from elsewhere can open the slip just created (?slip=) or the payment form (?pay=1)
  useEffect(() => {
    if (!bill) return;
    const slipId = searchParams.get('slip');
    const wantsPayment = searchParams.get('pay');
    if (!slipId && !wantsPayment) return;

    if (slipId) {
      setSlipPayment(bill.payments.find(p => p.id === slipId) || null);
    } else if (bill.status !== 'Paid' && bill.status !== 'Cancelled') {
      openPaymentForm();
    }
    setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bill, searchParams]);

  const paymentMutation = useMutation({
    mutationFn: () => partsBillService.addPayment(id!, {
      amount: Number(amount),
      payment_method: paymentMethod,
      payment_date: paymentDate,
      transaction_reference: transactionRef,
      notes: paymentNotes
    }),
    onSuccess: async (payment) => {
      toast.success(`Payment recorded: slip ${payment.slip_number}`);
      setIsPaymentOpen(false);
      invalidatePartsBills(queryClient);
      await queryClient.refetchQueries({ queryKey: ['parts-bill', id] });
      setSlipPayment(payment);
    },
    onError: (err: any) => toast.error(err.message || 'Failed to record payment')
  });

  const deletePaymentMutation = useMutation({
    mutationFn: (paymentId: string) => partsBillService.deletePayment(paymentId),
    onSuccess: () => {
      toast.success('Payment slip deleted and balance updated');
      setPaymentToDelete(null);
      invalidatePartsBills(queryClient);
    },
    onError: (err: any) => toast.error(err.message || 'Failed to delete payment slip')
  });

  const cancelMutation = useMutation({
    mutationFn: () => partsBillService.cancel(id!),
    onSuccess: () => {
      toast.success('Bill cancelled');
      setIsCancelOpen(false);
      invalidatePartsBills(queryClient);
    },
    onError: (err: any) => {
      setIsCancelOpen(false);
      toast.error(err.message || 'Failed to cancel bill');
    }
  });

  if (isLoading) {
    return (
      <div className="py-20 text-center text-text-secondary">
        <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary-accent mb-3" />
        Loading bill...
      </div>
    );
  }

  if (isError || !bill) {
    return (
      <div className="py-16 text-center space-y-4">
        <AlertCircle className="h-12 w-12 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-text-primary">Bill Not Found</h2>
        <Button variant="secondary" onClick={() => navigate('/accounts')}>Return to Accounts</Button>
      </div>
    );
  }

  const canTakePayment = bill.status !== 'Paid' && bill.status !== 'Cancelled';

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-custom/60 pb-5">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="p-2 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-xl transition-colors cursor-pointer border border-border-custom"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-text-primary font-mono">{bill.bill_number}</h1>
              <PartsBillStatusBadge status={bill.status} />
            </div>
            <p className="text-xs text-text-secondary">{bill.bill_type} bill • {formatDate(bill.bill_date)}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="secondary"
            onClick={() => setIsBillSlipOpen(true)}
            className="font-bold text-xs cursor-pointer border border-border-custom hover:bg-secondary-bg"
            leftIcon={<FileText className="h-4 w-4 text-primary-accent" />}
          >
            Bill PDF / Print
          </Button>
          {bill.status !== 'Cancelled' && (
            <Button
              variant="secondary"
              onClick={() => setIsCancelOpen(true)}
              className="font-bold text-xs cursor-pointer border border-border-custom hover:bg-secondary-bg"
              leftIcon={<Ban className="h-4 w-4 text-rose-400" />}
            >
              Cancel Bill
            </Button>
          )}
          {canTakePayment && (
            <Button
              variant="primary"
              onClick={openPaymentForm}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
              leftIcon={<CreditCard className="h-4 w-4" />}
            >
              Record Payment
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-card-bg border border-border-custom/80">
          <CardContent className="p-4 space-y-1 text-xs">
            <span className="text-[10px] text-text-secondary uppercase block">Customer</span>
            <p className="font-bold text-text-primary text-sm">{bill.customer_name}</p>
            {bill.customer_phone && <p className="font-semibold text-text-primary">{bill.customer_phone}</p>}
            {bill.client_id ? (
              <button
                onClick={() => navigate(`/clients/view/${bill.client_id}`)}
                className="text-[11px] font-bold text-primary-accent cursor-pointer pt-1"
              >
                View Client Profile →
              </button>
            ) : (
              <p className="text-[11px] text-text-secondary pt-1">Walk-in customer</p>
            )}
          </CardContent>
        </Card>
        <Card className="bg-card-bg border border-border-custom/80">
          <CardContent className="p-4 space-y-1 text-xs">
            <span className="text-[10px] text-text-secondary uppercase block">Vehicle</span>
            <p className="font-bold text-text-primary text-sm">{bill.vehicle_details || '—'}</p>
            {bill.due_date && <p className="text-text-secondary pt-1">Payment due: {formatDate(bill.due_date)}</p>}
            {bill.notes && <p className="text-text-secondary pt-1">{bill.notes}</p>}
          </CardContent>
        </Card>
        <Card className="bg-card-bg border border-border-custom/80">
          <CardContent className="p-4 space-y-1 text-xs">
            <div className="flex justify-between"><span className="text-text-secondary">Bill Total</span><span className="font-extrabold text-text-primary">{inr(bill.final_amount)}</span></div>
            <div className="flex justify-between"><span className="text-text-secondary">Collected</span><span className="font-bold text-emerald-400">{inr(bill.total_paid)}</span></div>
            <div className="flex justify-between"><span className="text-text-secondary">Balance Due</span><span className="font-extrabold text-rose-400">{inr(bill.remaining_balance)}</span></div>
          </CardContent>
        </Card>
      </div>

      {/* Items */}
      <Card className="bg-card-bg border border-border-custom/80 overflow-hidden">
        <CardHeader className="p-4 border-b border-border-custom">
          <h2 className="text-xs font-bold uppercase tracking-wider text-text-secondary">Parts & Services</h2>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-secondary-bg/50 border-b border-border-custom text-[10px] font-bold text-text-secondary uppercase tracking-wider">
              <tr>
                <th className="p-3">Description</th>
                <th className="p-3 text-right">Qty</th>
                <th className="p-3 text-right">Price</th>
                <th className="p-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {bill.items.map((item, idx) => (
                <tr key={idx} className="border-b border-border-custom/60">
                  <td className="p-3 font-semibold text-text-primary">{item.description}</td>
                  <td className="p-3 text-right text-text-secondary">{item.quantity}</td>
                  <td className="p-3 text-right text-text-secondary">{inr(item.unit_price)}</td>
                  <td className="p-3 text-right font-bold text-text-primary">{inr(item.amount)}</td>
                </tr>
              ))}
              {bill.discount_amount > 0 && (
                <tr>
                  <td colSpan={3} className="p-3 text-right text-text-secondary">Discount</td>
                  <td className="p-3 text-right font-bold text-emerald-400">- {inr(bill.discount_amount)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Payments */}
      <Card className="bg-card-bg border border-border-custom/80 overflow-hidden">
        <CardHeader className="p-4 border-b border-border-custom">
          <h2 className="text-xs font-bold uppercase tracking-wider text-text-secondary">Payments & Slips</h2>
        </CardHeader>
        {bill.payments.length === 0 ? (
          <p className="p-6 text-center text-xs text-text-secondary">No payments recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-secondary-bg/50 border-b border-border-custom text-[10px] font-bold text-text-secondary uppercase tracking-wider">
                <tr>
                  <th className="p-3">Slip #</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Method</th>
                  <th className="p-3">Reference</th>
                  <th className="p-3 text-right">Amount</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {bill.payments.map(payment => (
                  <tr key={payment.id} className="border-b border-border-custom/60">
                    <td className="p-3 font-mono font-bold text-primary-accent whitespace-nowrap">{payment.slip_number}</td>
                    <td className="p-3 text-text-secondary whitespace-nowrap">{formatDate(payment.payment_date)}</td>
                    <td className="p-3 text-text-secondary">{payment.payment_method}</td>
                    <td className="p-3 font-mono text-text-secondary">{payment.transaction_reference || '—'}</td>
                    <td className="p-3 text-right font-bold text-emerald-400">{inr(payment.amount)}</td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => setSlipPayment(payment)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-accent cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5" /> Slip
                      </button>
                      <button
                        onClick={() => setPaymentToDelete(payment)}
                        aria-label={`Delete slip ${payment.slip_number}`}
                        className="inline-flex items-center ml-3 text-text-secondary hover:text-rose-400 cursor-pointer align-middle"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Record payment */}
      {isPaymentOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <Card className="w-full max-w-lg bg-card-bg border border-border-custom shadow-2xl overflow-hidden">
            <CardHeader className="p-4 border-b border-border-custom flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-emerald-400" /> Record Payment
                </h3>
                <p className="text-[11px] text-text-secondary">
                  <span className="font-mono font-bold text-primary-accent">{bill.bill_number}</span> • {bill.customer_name} • {inr(bill.remaining_balance)} due
                </p>
              </div>
              <button
                onClick={() => setIsPaymentOpen(false)}
                aria-label="Close"
                className="p-1 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <form
              onSubmit={e => {
                e.preventDefault();
                paymentMutation.mutate();
              }}
            >
              <CardContent className="p-5 space-y-4 text-xs">
                <div className="space-y-1.5">
                  <label htmlFor="parts-pay-amount" className={labelClass}>Amount (₹) *</label>
                  <input
                    id="parts-pay-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    className={`${inputClass} text-sm font-bold`}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="parts-pay-date" className={labelClass}>Date *</label>
                    <input
                      id="parts-pay-date"
                      type="date"
                      required
                      value={paymentDate}
                      onChange={e => setPaymentDate(e.target.value)}
                      className={`${inputClass} cursor-pointer`}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="parts-pay-method" className={labelClass}>Method *</label>
                    <select
                      id="parts-pay-method"
                      value={paymentMethod}
                      onChange={e => setPaymentMethod(e.target.value as PartsPaymentMethod)}
                      className={`${inputClass} cursor-pointer`}
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Cheque">Cheque</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="parts-pay-ref" className={labelClass}>Reference (UTR / Cheque no.)</label>
                  <input
                    id="parts-pay-ref"
                    type="text"
                    value={transactionRef}
                    onChange={e => setTransactionRef(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="parts-pay-notes" className={labelClass}>Notes</label>
                  <textarea
                    id="parts-pay-notes"
                    rows={2}
                    value={paymentNotes}
                    onChange={e => setPaymentNotes(e.target.value)}
                    className="w-full bg-secondary-bg border border-border-custom focus:border-emerald-500 rounded-xl p-3 text-xs text-text-primary outline-none transition-all resize-none"
                  />
                </div>
              </CardContent>
              <div className="p-4 bg-secondary-bg/50 border-t border-border-custom flex justify-end gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => setIsPaymentOpen(false)} className="font-bold text-xs cursor-pointer">
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={paymentMutation.isPending} className="font-bold text-xs bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer">
                  Save & Create Slip
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {isBillSlipOpen && (
        <PartsSlipModal bill={bill} businessSettings={businessSettings} onClose={() => setIsBillSlipOpen(false)} />
      )}
      {slipPayment && (
        <PartsSlipModal bill={bill} payment={slipPayment} businessSettings={businessSettings} onClose={() => setSlipPayment(null)} />
      )}

      <ConfirmDialog
        isOpen={!!paymentToDelete}
        onClose={() => setPaymentToDelete(null)}
        onConfirm={() => {
          if (paymentToDelete) deletePaymentMutation.mutate(paymentToDelete.id);
        }}
        title="Delete Payment Slip"
        message={`Delete slip ${paymentToDelete?.slip_number} for ${paymentToDelete ? inr(paymentToDelete.amount) : ''}? The balance due will go back up. This cannot be undone.`}
        confirmText="Delete Slip"
        cancelText="Keep"
        variant="danger"
        isLoading={deletePaymentMutation.isPending}
      />
      <ConfirmDialog
        isOpen={isCancelOpen}
        onClose={() => setIsCancelOpen(false)}
        onConfirm={() => cancelMutation.mutate()}
        title="Cancel Bill"
        message={`Cancel bill ${bill.bill_number}? It stays on record but no longer counts towards totals or the customer's balance.`}
        confirmText="Cancel Bill"
        cancelText="Keep Bill"
        variant="danger"
        isLoading={cancelMutation.isPending}
      />
    </div>
  );
};

export default PartsBillDetails;
