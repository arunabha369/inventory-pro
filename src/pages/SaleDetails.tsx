import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Receipt,
  User,
  Car,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Clock,
  PlusCircle,
  Trash2,
  X,
  Loader2,
  IndianRupee,
  Printer,
  FileText,
  Pencil
} from 'lucide-react';
import toast from 'react-hot-toast';

import { accountService } from '../services/accountService';
import { settingsService } from '../services/settingsService';
import { InvoicePDFModal } from '../components/accounts/InvoicePDFModal';
import { ReceiptPDFModal } from '../components/accounts/ReceiptPDFModal';
import { Button } from '../components/ui/Button';
import { Card, CardHeader, CardContent } from '../components/ui/Card';
import type { SaleStatus, PaymentMethod, SalePayment } from '../types';
import { localDateStr } from '../utils/date';
import { invalidateSalesAndStock } from '../utils/invalidateQueries';

export const SaleDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // PDF Modals State
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [selectedReceiptPayment, setSelectedReceiptPayment] = useState<SalePayment | null>(null);

  // Record Payment Modal State
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentDate, setPaymentDate] = useState<string>(localDateStr());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [transactionRef, setTransactionRef] = useState<string>('');
  const [paymentNotes, setPaymentNotes] = useState<string>('');

  // Edit Sale Terms Modal State
  const [isTermsModalOpen, setIsTermsModalOpen] = useState(false);
  const [termsSaleAmount, setTermsSaleAmount] = useState<string>('');
  const [termsDiscount, setTermsDiscount] = useState<string>('');
  const [termsDueDate, setTermsDueDate] = useState<string>('');
  const [termsNotes, setTermsNotes] = useState<string>('');

  // Fetch Business Settings
  const { data: businessSettings } = useQuery({
    queryKey: ['business-settings'],
    queryFn: () => settingsService.getBusinessSettings()
  });

  // Fetch Sale Details
  const { data: sale, isLoading, isError } = useQuery({
    queryKey: ['sale-details', id],
    queryFn: () => accountService.getSaleById(id!),
    enabled: Boolean(id)
  });

  // Record Payment Mutation
  const createPaymentMutation = useMutation({
    mutationFn: (data: {
      sale_id: string;
      amount: number;
      payment_method: PaymentMethod;
      payment_date: string;
      transaction_reference?: string | null;
      notes?: string | null;
    }) => accountService.createPayment(data),
    onSuccess: () => {
      toast.success('Payment receipt logged successfully!');
      setIsPaymentModalOpen(false);
      setPaymentAmount('');
      setTransactionRef('');
      setPaymentNotes('');
      invalidateSalesAndStock(queryClient);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to record payment');
    }
  });

  // Delete Payment Receipt Mutation
  const deletePaymentMutation = useMutation({
    mutationFn: (paymentId: string) => accountService.deletePayment(paymentId),
    onSuccess: () => {
      toast.success('Payment receipt deleted and balance recomputed.');
      invalidateSalesAndStock(queryClient);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to delete payment receipt');
    }
  });

  // Update Sale Terms Mutation
  const updateTermsMutation = useMutation({
    mutationFn: () => accountService.updateSale(id!, {
      sale_amount: parseFloat(termsSaleAmount),
      discount_amount: termsDiscount ? parseFloat(termsDiscount) : 0,
      due_date: termsDueDate || null,
      notes: termsNotes.trim() || null
    }),
    onSuccess: () => {
      toast.success('Sale terms updated');
      setIsTermsModalOpen(false);
      invalidateSalesAndStock(queryClient);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to update sale terms');
    }
  });

  // Submit Payment Handler
  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sale) return;

    const amt = parseFloat(paymentAmount);
    if (isNaN(amt) || amt <= 0) {
      toast.error('Please enter a valid payment amount greater than 0.');
      return;
    }
    if (amt > sale.remaining_balance + 0.01) {
      toast.error(`Payment amount (₹${amt.toLocaleString()}) cannot exceed remaining balance (₹${sale.remaining_balance.toLocaleString()}).`);
      return;
    }

    createPaymentMutation.mutate({
      sale_id: sale.id,
      amount: amt,
      payment_method: paymentMethod,
      payment_date: paymentDate,
      transaction_reference: transactionRef.trim() || null,
      notes: paymentNotes.trim() || null
    });
  };

  // Status Badge Helper
  const getStatusBadge = (status: SaleStatus) => {
    switch (status) {
      case 'Paid':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="h-4 w-4" /> Paid in Full
          </span>
        );
      case 'Partial':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/30">
            <Clock className="h-4 w-4" /> Partially Paid
          </span>
        );
      case 'Pending':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30">
            <Clock className="h-4 w-4" /> Payment Pending
          </span>
        );
      case 'Overdue':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase px-3 py-1 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/30 animate-pulse">
            <AlertCircle className="h-4 w-4" /> Payment Overdue
          </span>
        );
      case 'Cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase px-3 py-1 rounded-full bg-secondary-bg text-slate-400 border border-border-custom">
            <X className="h-4 w-4" /> Cancelled Sale
          </span>
        );
      default:
        return null;
    }
  };

  if (isLoading) {
    return (
      <div className="py-20 text-center text-text-secondary">
        <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary-accent mb-3" />
        Loading sale invoice details...
      </div>
    );
  }

  if (isError || !sale) {
    return (
      <div className="py-16 text-center space-y-4">
        <AlertCircle className="h-12 w-12 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-text-primary">Sale Invoice Not Found</h2>
        <p className="text-xs text-text-secondary">The requested sale record does not exist or was removed.</p>
        <Button variant="secondary" onClick={() => navigate('/accounts')}>
          Return to Accounts
        </Button>
      </div>
    );
  }

  const percentPaid = sale.final_amount > 0 ? Math.min(100, Math.round((sale.total_paid / sale.final_amount) * 100)) : 0;

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* Back Button & Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-custom/60 pb-5">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/accounts')}
            className="p-2 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-xl transition-colors cursor-pointer border border-border-custom"
            title="Back to Accounts"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-text-primary font-mono">{sale.invoice_number}</h1>
              {getStatusBadge(sale.status)}
            </div>
            <p className="text-xs text-text-secondary">
              Sale Invoice Record • Generated on {new Date(sale.sale_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="secondary"
            onClick={() => setIsInvoiceModalOpen(true)}
            className="font-bold text-xs cursor-pointer border border-border-custom hover:bg-secondary-bg"
            leftIcon={<FileText className="h-4 w-4 text-primary-accent" />}
          >
            Invoice PDF / Print
          </Button>

          {sale.status !== 'Cancelled' && (
            <Button
              variant="secondary"
              onClick={() => {
                setTermsSaleAmount(String(sale.sale_amount));
                setTermsDiscount(String(sale.discount_amount));
                setTermsDueDate(sale.due_date || '');
                setTermsNotes(sale.notes || '');
                setIsTermsModalOpen(true);
              }}
              className="font-bold text-xs cursor-pointer border border-border-custom hover:bg-secondary-bg"
              leftIcon={<Pencil className="h-4 w-4 text-primary-accent" />}
            >
              Edit Price / Due Date
            </Button>
          )}

          {sale.status !== 'Paid' && sale.status !== 'Cancelled' && (
            <Button
              variant="primary"
              onClick={() => {
                setPaymentAmount(String(sale.remaining_balance));
                setIsPaymentModalOpen(true);
              }}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer shadow-lg shadow-emerald-500/20"
              leftIcon={<CreditCard className="h-4 w-4" />}
            >
              Record Payment Installment
            </Button>
          )}
        </div>
      </div>

      {/* 4 Metadata Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Customer Profile Card */}
        <Card className="bg-card-bg border border-border-custom/80">
          <CardHeader className="p-4 border-b border-border-custom flex items-center gap-2">
            <User className="h-4 w-4 text-primary-accent" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-text-secondary">Customer Information</h2>
          </CardHeader>
          <CardContent className="p-4 space-y-2 text-xs">
            <div>
              <span className="text-[10px] text-text-secondary uppercase block">Customer Name</span>
              <p className="font-bold text-text-primary text-sm">{sale.client_name}</p>
            </div>
            {sale.client_phone && (
              <div>
                <span className="text-[10px] text-text-secondary uppercase block">Phone Number</span>
                <p className="font-semibold text-text-primary">{sale.client_phone}</p>
              </div>
            )}
            {sale.client_email && (
              <div>
                <span className="text-[10px] text-text-secondary uppercase block">Email Address</span>
                <p className="font-semibold text-text-primary">{sale.client_email}</p>
              </div>
            )}
            <div className="pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate(`/clients/view/${sale.client_id}`)}
                className="text-[11px] font-bold text-primary-accent px-0 h-auto cursor-pointer"
              >
                View Client Profile →
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Vehicle & Chassis Card */}
        <Card className="bg-card-bg border border-border-custom/80">
          <CardHeader className="p-4 border-b border-border-custom flex items-center gap-2">
            <Car className="h-4 w-4 text-purple-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-text-secondary">Purchased Vehicle Specs</h2>
          </CardHeader>
          <CardContent className="p-4 space-y-2 text-xs">
            <div>
              <span className="text-[10px] text-text-secondary uppercase block">Vehicle Model</span>
              <p className="font-bold text-text-primary text-sm">{sale.car_brand} {sale.car_model}</p>
              {sale.car_variant && <p className="text-[10px] text-text-secondary">{sale.car_variant}</p>}
            </div>
            <div>
              <span className="text-[10px] text-text-secondary uppercase block">Assigned Chassis #</span>
              <p className="font-mono font-bold text-primary-accent text-sm">{sale.chassis_number}</p>
            </div>
            <div className="pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate(`/cars/view/${sale.car_id}`)}
                className="text-[11px] font-bold text-primary-accent px-0 h-auto cursor-pointer"
              >
                Inspect Vehicle Details →
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Pricing Breakdown Card */}
        <Card className="bg-card-bg border border-border-custom/80">
          <CardHeader className="p-4 border-b border-border-custom flex items-center gap-2">
            <IndianRupee className="h-4 w-4 text-emerald-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-text-secondary">Price & Discount Breakdown</h2>
          </CardHeader>
          <CardContent className="p-4 space-y-2.5 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-text-secondary">Base Vehicle Price:</span>
              <span className="font-semibold text-text-primary">₹{sale.sale_amount.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-text-secondary">Discount Applied:</span>
              <span className="font-bold text-emerald-400">- ₹{sale.discount_amount.toLocaleString('en-IN')}</span>
            </div>
            <div className="border-t border-border-custom pt-2 flex justify-between items-center">
              <span className="font-bold text-text-primary">Final Agreed Amount:</span>
              <span className="font-extrabold text-base text-text-primary">₹{sale.final_amount.toLocaleString('en-IN')}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Payment Settlement Overview Bar */}
      <Card className="bg-card-bg border border-border-custom/80 p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-bold text-text-secondary uppercase tracking-wider">Payment Settlement Progress</h3>
            <p className="text-sm font-extrabold text-text-primary mt-0.5">
              Collected <span className="text-emerald-400">₹{sale.total_paid.toLocaleString('en-IN')}</span> of ₹{sale.final_amount.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-text-secondary uppercase block">Remaining Balance</span>
            <span className="text-xl font-extrabold text-rose-400">₹{sale.remaining_balance.toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-secondary-bg h-3 rounded-full overflow-hidden border border-border-custom/50">
          <div
            className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full transition-all duration-500 rounded-full"
            style={{ width: `${percentPaid}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px] text-text-secondary font-bold">
          <span>{percentPaid}% Settlement Completed</span>
          {sale.due_date && <span>Settlement Due Date: {new Date(sale.due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
        </div>
      </Card>

      {/* Payment History Receipts Ledger */}
      <Card className="bg-card-bg border border-border-custom/80 overflow-hidden">
        <CardHeader className="p-4 border-b border-border-custom flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-text-primary flex items-center gap-2">
              <Receipt className="h-4 w-4 text-emerald-400" /> Payment Receipts History Ledger
            </h2>
            <p className="text-[11px] text-text-secondary">
              List of all payment installments recorded for invoice {sale.invoice_number}.
            </p>
          </div>
          {sale.status !== 'Paid' && sale.status !== 'Cancelled' && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setPaymentAmount(String(sale.remaining_balance));
                setIsPaymentModalOpen(true);
              }}
              className="text-xs font-bold cursor-pointer"
              leftIcon={<PlusCircle className="h-3.5 w-3.5" />}
            >
              Add Payment Receipt
            </Button>
          )}
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-secondary-bg/80 border-b border-border-custom text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                <th className="py-3 px-4">Receipt #</th>
                <th className="py-3 px-4">Payment Date</th>
                <th className="py-3 px-4 text-right">Amount Paid</th>
                <th className="py-3 px-4">Payment Method</th>
                <th className="py-3 px-4">Transaction Reference</th>
                <th className="py-3 px-4">Notes / Remarks</th>
                <th className="py-3 px-4">Received By</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-custom/50">
              {sale.payments && sale.payments.length > 0 ? (
                sale.payments.map(payment => (
                  <tr key={payment.id} className="hover:bg-secondary-bg/70 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                      {payment.receipt_number}
                    </td>
                    <td className="py-3 px-4 text-text-primary font-semibold">
                      {new Date(payment.payment_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="py-3 px-4 text-right font-extrabold text-emerald-400">
                      ₹{payment.amount.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-text-primary px-2 py-0.5 rounded-md bg-secondary-bg border border-border-custom text-[11px]">
                        {payment.payment_method}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-text-secondary">
                      {payment.transaction_reference || '—'}
                    </td>
                    <td className="py-3 px-4 text-text-secondary max-w-[200px] truncate">
                      {payment.notes || '—'}
                    </td>
                    <td className="py-3 px-4 text-text-secondary font-medium">
                      {payment.received_by}
                    </td>
                    <td className="py-3 px-4 text-right space-x-1">
                      <button
                        onClick={() => setSelectedReceiptPayment(payment)}
                        className="p-1.5 hover:bg-secondary-bg text-emerald-400 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1 font-bold text-[10px]"
                        title="Download / Print Payment Receipt PDF"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Receipt PDF
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`Are you sure you want to delete receipt ${payment.receipt_number}?`)) {
                            deletePaymentMutation.mutate(payment.id);
                          }
                        }}
                        className="p-1.5 hover:bg-rose-950/40 text-rose-400 rounded-lg transition-colors cursor-pointer inline-flex"
                        title="Delete Receipt"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-text-secondary">
                    <Receipt className="h-7 w-7 mx-auto text-slate-600 mb-2" />
                    No payment receipts logged for this sale invoice yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* RECORD PAYMENT MODAL */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <Card className="w-full max-w-lg bg-card-bg border border-border-custom shadow-2xl overflow-hidden">
            <CardHeader className="p-4 border-b border-border-custom flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-emerald-400" /> Record Payment Receipt
                </h3>
                <p className="text-[11px] text-text-secondary">
                  Invoice <span className="font-mono font-bold text-primary-accent">{sale.invoice_number}</span> • {sale.client_name}
                </p>
              </div>
              <button
                onClick={() => setIsPaymentModalOpen(false)}
                className="p-1 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>

            <form onSubmit={handlePaymentSubmit}>
              <CardContent className="p-5 space-y-4 text-xs">
                {/* Sale Details Summary Pill */}
                <div className="p-3 bg-secondary-bg border border-border-custom rounded-xl grid grid-cols-3 gap-2 text-center">
                  <div>
                    <span className="text-[10px] text-text-secondary block">Final Price</span>
                    <span className="font-extrabold text-text-primary">₹{sale.final_amount.toLocaleString('en-IN')}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-text-secondary block">Collected</span>
                    <span className="font-bold text-emerald-400">₹{sale.total_paid.toLocaleString('en-IN')}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-text-secondary block">Remaining Due</span>
                    <span className="font-extrabold text-rose-400">₹{sale.remaining_balance.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                {/* Amount Input */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                    Payment Amount (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    max={sale.remaining_balance}
                    required
                    value={paymentAmount}
                    onChange={e => setPaymentAmount(e.target.value)}
                    placeholder="Enter amount paid..."
                    className="w-full h-11 bg-secondary-bg border border-border-custom focus:border-emerald-500 rounded-xl px-4 text-sm font-bold text-text-primary outline-none transition-all"
                  />
                  <p className="text-[10px] text-text-secondary">
                    Maximum allowed for full settlement: <span className="font-bold text-emerald-400">₹{sale.remaining_balance.toLocaleString('en-IN')}</span>
                  </p>
                </div>

                {/* Payment Date & Method */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                      Payment Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={paymentDate}
                      onChange={e => setPaymentDate(e.target.value)}
                      className="w-full h-11 bg-secondary-bg border border-border-custom focus:border-emerald-500 rounded-xl px-3 text-xs text-text-primary outline-none transition-all cursor-pointer"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                      Payment Method *
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full h-11 bg-secondary-bg border border-border-custom focus:border-emerald-500 rounded-xl px-3 text-xs text-text-primary outline-none transition-all cursor-pointer"
                    >
                      <option value="Cash">Cash</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="UPI">UPI</option>
                      <option value="Cheque">Cheque</option>
                      <option value="Vehicle Loan / Finance">Vehicle Loan / Finance</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                {/* Transaction Reference */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                    Transaction Reference (Cheque # / UTR / Loan Ref)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. UTR123456789 or Cheque #004512"
                    value={transactionRef}
                    onChange={e => setTransactionRef(e.target.value)}
                    className="w-full h-11 bg-secondary-bg border border-border-custom focus:border-emerald-500 rounded-xl px-4 text-xs text-text-primary outline-none transition-all"
                  />
                </div>

                {/* Payment Notes */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                    Optional Notes / Remarks
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Deposit details, bank branch, or payment comments..."
                    value={paymentNotes}
                    onChange={e => setPaymentNotes(e.target.value)}
                    className="w-full bg-secondary-bg border border-border-custom focus:border-emerald-500 rounded-xl p-3 text-xs text-text-primary outline-none transition-all resize-none"
                  />
                </div>
              </CardContent>

              <div className="p-4 bg-secondary-bg/50 border-t border-border-custom flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="font-bold text-xs cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={createPaymentMutation.isPending}
                  className="font-bold text-xs bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                >
                  Save Receipt & Update Balance
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
      {/* EDIT SALE TERMS MODAL */}
      {isTermsModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <Card className="w-full max-w-lg bg-card-bg border border-border-custom shadow-2xl overflow-hidden">
            <CardHeader className="p-4 border-b border-border-custom flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <Pencil className="h-4 w-4 text-primary-accent" /> Edit Price / Due Date
                </h3>
                <p className="text-[11px] text-text-secondary">
                  Invoice <span className="font-mono font-bold text-primary-accent">{sale.invoice_number}</span> • {sale.client_name}
                </p>
              </div>
              <button
                onClick={() => setIsTermsModalOpen(false)}
                className="p-1 hover:bg-secondary-bg text-text-secondary hover:text-text-primary rounded-lg transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>

            <form onSubmit={e => { e.preventDefault(); updateTermsMutation.mutate(); }}>
              <CardContent className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                      Sale Amount (₹) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={termsSaleAmount}
                      onChange={e => setTermsSaleAmount(e.target.value)}
                      className="w-full h-11 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl px-4 text-sm font-bold text-text-primary outline-none transition-all"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                      Discount (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={termsDiscount}
                      onChange={e => setTermsDiscount(e.target.value)}
                      className="w-full h-11 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl px-4 text-sm font-bold text-text-primary outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                    Payment Due Date
                  </label>
                  <input
                    type="date"
                    value={termsDueDate}
                    onChange={e => setTermsDueDate(e.target.value)}
                    className="w-full h-11 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl px-3 text-xs text-text-primary outline-none transition-all cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                    Notes
                  </label>
                  <textarea
                    rows={2}
                    value={termsNotes}
                    onChange={e => setTermsNotes(e.target.value)}
                    className="w-full bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl p-3 text-xs text-text-primary outline-none transition-all resize-none"
                  />
                </div>
              </CardContent>

              <div className="p-4 bg-secondary-bg/50 border-t border-border-custom flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setIsTermsModalOpen(false)}
                  className="font-bold text-xs cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={updateTermsMutation.isPending}
                  className="font-bold text-xs cursor-pointer"
                >
                  Save Changes
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* INVOICE PDF PREVIEW / PRINT MODAL */}
      {isInvoiceModalOpen && (
        <InvoicePDFModal
          sale={sale}
          businessSettings={businessSettings}
          onClose={() => setIsInvoiceModalOpen(false)}
        />
      )}

      {/* RECEIPT PDF PREVIEW / PRINT MODAL */}
      {selectedReceiptPayment && (
        <ReceiptPDFModal
          sale={sale}
          payment={selectedReceiptPayment}
          businessSettings={businessSettings}
          onClose={() => setSelectedReceiptPayment(null)}
        />
      )}
    </div>
  );
};

export default SaleDetails;
