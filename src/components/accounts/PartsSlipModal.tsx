import React, { useState } from 'react';
import { Download, Printer, X, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { downloadElementAsPDF, printElement } from '../../utils/pdfGenerator';
import { roundMoney } from '../../utils/money';
import type { PartsBill, PartsBillPayment } from '../../types';
import type { BusinessSettings } from '../../services/settingsService';

interface PartsSlipModalProps {
  bill: PartsBill;
  /** The payment this slip is for. Without it, the document is the bill itself. */
  payment?: PartsBillPayment | null;
  businessSettings?: BusinessSettings | null;
  onClose: () => void;
}

const inr = (amount: number) =>
  `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2 })}`;
const formatDate = (date: string) =>
  new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const DOCUMENT_ID = 'printable-parts-slip';
const sectionLabel: React.CSSProperties = { fontSize: '9px', fontWeight: 900, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '4px' };
const cell: React.CSSProperties = { padding: '8px 12px', borderBottom: '1px solid #e2e8f0' };

export const PartsSlipModal: React.FC<PartsSlipModalProps> = ({ bill, payment, businessSettings, onClose }) => {
  const [isExporting, setIsExporting] = useState(false);

  const documentNumber = payment ? payment.slip_number : bill.bill_number;
  const fileName = `${payment ? 'Slip' : 'Bill'}_${documentNumber}.pdf`;

  // Balance as it stood when this payment was made, so reprinting an old slip shows the same figures
  const paidSoFar = payment
    ? roundMoney(
        bill.payments
          .filter(p => p.created_at <= payment.created_at)
          .reduce((sum, p) => sum + p.amount, 0)
      )
    : bill.total_paid;
  const balanceDue = Math.max(0, roundMoney(bill.final_amount - paidSoFar));

  const businessName = businessSettings?.business_name || 'Dealership';
  const contact = [
    businessSettings?.phone && `Phone: ${businessSettings.phone}`,
    businessSettings?.email && `Email: ${businessSettings.email}`
  ].filter(Boolean).join(' • ');

  const handleDownload = async () => {
    setIsExporting(true);
    try {
      await downloadElementAsPDF(DOCUMENT_ID, fileName);
      toast.success(`${documentNumber} downloaded`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to generate PDF');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto animate-fade-in print:p-0 print:bg-white print:static">
      <div className="bg-card-bg border border-border-custom rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden print:border-none print:shadow-none print:max-w-none print:max-h-none print:w-full print:rounded-none">
        <div className="p-4 bg-secondary-bg border-b border-border-custom flex flex-wrap items-center justify-between gap-2 shrink-0 print:hidden">
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-sm text-emerald-400">{documentNumber}</span>
            <span className="text-xs text-text-secondary">• {payment ? 'Payment Slip' : 'Bill'} Preview</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownload}
              disabled={isExporting}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              Download PDF
            </button>
            <button
              onClick={() => printElement(DOCUMENT_ID)}
              className="px-3.5 py-1.5 bg-card-bg hover:bg-secondary-bg text-text-primary border border-border-custom rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-secondary-bg rounded-xl transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 bg-secondary-bg/60 print:p-0 print:bg-white print:overflow-visible">
          <div
            id={DOCUMENT_ID}
            style={{
              width: '794px',
              maxWidth: '100%',
              margin: '0 auto',
              backgroundColor: '#ffffff',
              color: '#0f172a',
              padding: '32px',
              fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
              fontSize: '11px',
              lineHeight: '1.4',
              boxSizing: 'border-box'
            }}
          >
            {/* HEADER */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', borderBottom: '2px solid #0f172a', paddingBottom: '16px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                {businessSettings?.logo && (
                  <img
                    src={businessSettings.logo}
                    alt={businessName}
                    style={{ width: '60px', height: '60px', objectFit: 'contain', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                  />
                )}
                <div>
                  <h1 style={{ fontSize: '18px', fontWeight: 900, textTransform: 'uppercase', margin: 0, letterSpacing: '-0.3px' }}>{businessName}</h1>
                  {businessSettings?.address && <p style={{ fontSize: '11px', color: '#475569', margin: '2px 0 0 0', fontWeight: 500 }}>{businessSettings.address}</p>}
                  {contact && <p style={{ fontSize: '11px', color: '#475569', margin: '2px 0 0 0', fontWeight: 500 }}>{contact}</p>}
                </div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <span style={{ display: 'inline-block', backgroundColor: payment ? '#047857' : '#0f172a', color: '#ffffff', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '1.5px', padding: '3px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                  {payment ? 'Payment Slip' : `${bill.bill_type} Bill`}
                </span>
                <p style={{ fontFamily: 'monospace', fontWeight: 900, fontSize: '16px', margin: 0 }}>{documentNumber}</p>
                <p style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, margin: '2px 0 0 0' }}>
                  Date: {formatDate(payment ? payment.payment_date : bill.bill_date)}
                </p>
                {payment && (
                  <p style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, margin: '2px 0 0 0' }}>
                    Bill Ref: <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f172a' }}>{bill.bill_number}</span>
                  </p>
                )}
                {bill.cancelled_at && <p style={{ fontSize: '12px', color: '#b91c1c', fontWeight: 900, margin: '4px 0 0 0' }}>CANCELLED</p>}
              </div>
            </div>

            {/* CUSTOMER */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
              <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px' }}>
                <span style={sectionLabel}>{payment ? 'Received From' : 'Bill To'}</span>
                <h3 style={{ fontSize: '13px', fontWeight: 800, margin: 0 }}>{bill.customer_name}</h3>
                {bill.customer_phone && <p style={{ fontSize: '11px', color: '#334155', fontWeight: 600, margin: '2px 0 0 0' }}>Phone: {bill.customer_phone}</p>}
              </div>
              <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px' }}>
                <span style={sectionLabel}>Vehicle</span>
                <h3 style={{ fontSize: '13px', fontWeight: 800, margin: 0 }}>{bill.vehicle_details || '—'}</h3>
                {!payment && bill.due_date && <p style={{ fontSize: '11px', color: '#334155', fontWeight: 600, margin: '2px 0 0 0' }}>Payment due: {formatDate(bill.due_date)}</p>}
              </div>
            </div>

            {/* AMOUNT RECEIVED */}
            {payment && (
              <div style={{ padding: '16px', backgroundColor: '#ecfdf5', border: '2px solid #10b981', borderRadius: '12px', marginBottom: '16px', textAlign: 'center' }}>
                <span style={{ ...sectionLabel, color: '#065f46' }}>Amount Received</span>
                <span style={{ fontSize: '28px', fontWeight: 900, color: '#047857' }}>{inr(payment.amount)}</span>
                <p style={{ fontSize: '11px', color: '#065f46', fontWeight: 700, margin: '4px 0 0 0' }}>
                  Method: {payment.payment_method}
                  {payment.transaction_reference && <span> • Ref: <span style={{ fontFamily: 'monospace' }}>{payment.transaction_reference}</span></span>}
                </p>
              </div>
            )}

            {/* ITEMS */}
            <div style={{ marginBottom: '16px' }}>
              <span style={sectionLabel}>Parts & Services</span>
              <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #e2e8f0' }}>
                <thead>
                  <tr style={{ backgroundColor: '#0f172a', color: '#ffffff', fontSize: '10px', textAlign: 'left' }}>
                    <th style={{ padding: '8px 12px' }}>Description</th>
                    <th style={{ padding: '8px 12px', textAlign: 'right' }}>Qty</th>
                    <th style={{ padding: '8px 12px', textAlign: 'right' }}>Price</th>
                    <th style={{ padding: '8px 12px', textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {bill.items.map((item, idx) => (
                    <tr key={idx}>
                      <td style={{ ...cell, fontWeight: 600 }}>{item.description}</td>
                      <td style={{ ...cell, textAlign: 'right' }}>{item.quantity}</td>
                      <td style={{ ...cell, textAlign: 'right' }}>{inr(item.unit_price)}</td>
                      <td style={{ ...cell, textAlign: 'right', fontWeight: 700 }}>{inr(item.amount)}</td>
                    </tr>
                  ))}
                  {bill.discount_amount > 0 && (
                    <tr>
                      <td colSpan={3} style={{ ...cell, textAlign: 'right', fontWeight: 600, color: '#64748b' }}>Discount</td>
                      <td style={{ ...cell, textAlign: 'right', fontWeight: 700, color: '#047857' }}>- {inr(bill.discount_amount)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* BALANCE */}
            <div style={{ backgroundColor: '#0f172a', color: '#ffffff', borderRadius: '10px', padding: '12px 14px', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', textAlign: 'center', marginBottom: '16px' }}>
              <div>
                <span style={{ fontSize: '9px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Bill Total</span>
                <span style={{ fontSize: '15px', fontWeight: 900 }}>{inr(bill.final_amount)}</span>
              </div>
              <div>
                <span style={{ fontSize: '9px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Total Paid</span>
                <span style={{ fontSize: '15px', fontWeight: 900, color: '#34d399' }}>{inr(paidSoFar)}</span>
              </div>
              <div>
                <span style={{ fontSize: '9px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Balance Due</span>
                <span style={{ fontSize: '15px', fontWeight: 900, color: balanceDue > 0 ? '#f87171' : '#34d399' }}>{inr(balanceDue)}</span>
              </div>
            </div>

            {(payment?.notes || bill.notes) && (
              <p style={{ fontSize: '11px', color: '#334155', margin: '0 0 16px 0' }}>
                <span style={{ fontWeight: 700 }}>Notes:</span> {payment?.notes || bill.notes}
              </p>
            )}

            {/* SIGNATURES */}
            <div style={{ marginTop: '24px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', textAlign: 'center', fontSize: '10px', fontWeight: 600, color: '#475569' }}>
              <div>
                <div style={{ height: '32px', borderBottom: '1px dashed #94a3b8', marginBottom: '4px' }} />
                <p style={{ margin: 0 }}>Customer Signature</p>
              </div>
              <div>
                <div style={{ height: '32px', borderBottom: '1px dashed #94a3b8', marginBottom: '4px' }} />
                <p style={{ margin: 0 }}>Authorized Signatory</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PartsSlipModal;
