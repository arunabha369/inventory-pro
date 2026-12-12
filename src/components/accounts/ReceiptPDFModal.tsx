import React, { useState } from 'react';
import { Download, Printer, X, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { downloadElementAsPDF, printElement, computeReceiptBalanceSnapshot } from '../../utils/pdfGenerator';
import type { SaleWithDetails, SalePayment } from '../../types';
import type { BusinessSettings } from '../../services/settingsService';

interface ReceiptPDFModalProps {
  sale: SaleWithDetails;
  payment: SalePayment;
  businessSettings?: BusinessSettings | null;
  onClose: () => void;
}

export const ReceiptPDFModal: React.FC<ReceiptPDFModalProps> = ({
  sale,
  payment,
  businessSettings,
  onClose
}) => {
  const [isExporting, setIsExporting] = useState(false);

  const snapshot = computeReceiptBalanceSnapshot(sale, payment.id);

  const handleDownload = async () => {
    setIsExporting(true);
    try {
      await downloadElementAsPDF('printable-receipt-document', `Receipt_${payment.receipt_number}.pdf`);
      toast.success(`Receipt ${payment.receipt_number} downloaded successfully!`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to generate Receipt PDF');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    printElement('printable-receipt-document');
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto animate-fade-in print:p-0 print:bg-white print:static">
      <div className="bg-card-bg border border-border-custom rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden print:border-none print:shadow-none print:max-w-none print:max-h-none print:w-full print:rounded-none">
        
        {/* Screen Header Controls (Hidden during print) */}
        <div className="p-4 bg-secondary-bg border-b border-border-custom flex items-center justify-between shrink-0 print:hidden">
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-sm text-emerald-400">{payment.receipt_number}</span>
            <span className="text-xs text-text-secondary">• Payment Receipt PDF Preview</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownload}
              disabled={isExporting}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              Download Receipt PDF
            </button>
            <button
              onClick={handlePrint}
              className="px-3.5 py-1.5 bg-card-bg hover:bg-secondary-bg text-text-primary border border-border-custom rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Receipt
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-secondary-bg rounded-xl transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable Document Container */}
        <div className="flex-1 overflow-y-auto p-6 bg-secondary-bg/60 print:p-0 print:bg-white print:overflow-visible">
          <div
            id="printable-receipt-document"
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
              boxSizing: 'border-box',
              position: 'relative'
            }}
          >
            {/* DEALERSHIP HEADER */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #0f172a', paddingBottom: '16px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                {businessSettings?.logo ? (
                  <img
                    src={businessSettings.logo}
                    alt={businessSettings.business_name}
                    style={{ width: '60px', height: '60px', maxWidth: '60px', maxHeight: '60px', objectFit: 'contain', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                  />
                ) : (
                  <div style={{ width: '54px', height: '54px', backgroundColor: '#0f172a', color: '#ffffff', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '900', fontSize: '18px', textAlign: 'center', lineHeight: '54px' }}>
                    {(businessSettings?.business_name || 'Inventory Pro').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <h1 style={{ fontSize: '18px', fontWeight: '900', color: '#0f172a', textTransform: 'uppercase', margin: 0, letterSpacing: '-0.3px' }}>
                    {businessSettings?.business_name || 'Inventory Pro'}
                  </h1>
                  {businessSettings?.address && <p style={{ fontSize: '11px', color: '#475569', margin: '2px 0 0 0', fontWeight: '500' }}>{businessSettings.address}</p>}
                  <p style={{ fontSize: '11px', color: '#475569', margin: '2px 0 0 0', fontWeight: '500' }}>
                    {[businessSettings?.phone && `Phone: ${businessSettings.phone}`, businessSettings?.email && `Email: ${businessSettings.email}`].filter(Boolean).join(' • ')}
                  </p>
                </div>
              </div>

              {/* Receipt Title & Meta */}
              <div style={{ textAlign: 'right' }}>
                <span style={{ display: 'inline-block', backgroundColor: '#047857', color: '#ffffff', fontSize: '10px', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '1.5px', padding: '3px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                  PAYMENT RECEIPT
                </span>
                <p style={{ fontFamily: 'monospace', fontWeight: '900', fontSize: '16px', color: '#0f172a', margin: 0 }}>{payment.receipt_number}</p>
                <p style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', margin: '2px 0 0 0' }}>
                  Date: {new Date(payment.payment_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
                <p style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', margin: '2px 0 0 0' }}>
                  Invoice Ref: <span style={{ fontFamily: 'monospace', fontWeight: '700', color: '#0f172a' }}>{sale.invoice_number}</span>
                </p>
              </div>
            </div>

            {/* CUSTOMER & VEHICLE REFERENCE GRID */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
              {/* Customer Box */}
              <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px' }}>
                <span style={{ fontSize: '9px', fontWeight: '900', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '4px' }}>RECEIVED FROM (CUSTOMER)</span>
                <h3 style={{ fontSize: '13px', fontWeight: '800', color: '#0f172a', margin: 0 }}>{sale.client_name}</h3>
                {sale.client_phone && <p style={{ fontSize: '11px', color: '#334155', fontWeight: '600', margin: '2px 0 0 0' }}>Phone: {sale.client_phone}</p>}
                {sale.client_email && <p style={{ fontSize: '11px', color: '#475569', fontWeight: '500', margin: '2px 0 0 0' }}>Email: {sale.client_email}</p>}
              </div>

              {/* Vehicle Specs Box */}
              <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px' }}>
                <span style={{ fontSize: '9px', fontWeight: '900', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '4px' }}>VEHICLE & UNIT SPECS</span>
                <h3 style={{ fontSize: '13px', fontWeight: '800', color: '#0f172a', margin: 0 }}>{sale.car_brand} {sale.car_model}</h3>
                {sale.car_variant && <p style={{ fontSize: '11px', color: '#475569', fontWeight: '500', margin: '2px 0 0 0' }}>Variant: {sale.car_variant}</p>}
                <p style={{ fontSize: '11px', color: '#0f172a', fontWeight: '700', margin: '4px 0 0 0' }}>Chassis #: <span style={{ backgroundColor: '#e2e8f0', color: '#0f172a', fontFamily: 'monospace', padding: '2px 6px', borderRadius: '4px' }}>{sale.chassis_number}</span></p>
              </div>
            </div>

            {/* AMOUNT RECEIVED HIGHLIGHT BOX */}
            <div style={{ padding: '16px', backgroundColor: '#ecfdf5', border: '2px solid #10b981', borderRadius: '12px', marginBottom: '16px', textAlign: 'center' }}>
              <span style={{ fontSize: '9px', fontWeight: '900', color: '#065f46', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '4px' }}>
                AMOUNT RECEIVED IN THIS RECEIPT
              </span>
              <span style={{ fontSize: '28px', fontWeight: '900', color: '#047857' }}>
                ₹{payment.amount.toLocaleString('en-IN')}
              </span>
              <p style={{ fontSize: '11px', color: '#065f46', fontWeight: '700', margin: '4px 0 0 0' }}>
                Method: <span style={{ textDecoration: 'underline' }}>{payment.payment_method}</span>
                {payment.transaction_reference && <span> • Ref / UTR: <span style={{ fontFamily: 'monospace' }}>{payment.transaction_reference}</span></span>}
              </p>
            </div>

            {/* PAYMENT & AUDIT DETAILS TABLE */}
            <div style={{ marginBottom: '16px' }}>
              <span style={{ fontSize: '9px', fontWeight: '900', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '4px' }}>RECEIPT TRANSACTION BREAKDOWN</span>
              <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
                <tbody style={{ fontSize: '11px', fontWeight: '500' }}>
                  <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '8px 12px', fontWeight: '700', color: '#64748b', width: '35%' }}>Payment Method:</td>
                    <td style={{ padding: '8px 12px', fontWeight: '800', color: '#0f172a' }}>{payment.payment_method}</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '8px 12px', fontWeight: '700', color: '#64748b' }}>Transaction Reference:</td>
                    <td style={{ padding: '8px 12px', fontFamily: 'monospace', fontWeight: '700', color: '#0f172a' }}>{payment.transaction_reference || '—'}</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '8px 12px', fontWeight: '700', color: '#64748b' }}>Received By:</td>
                    <td style={{ padding: '8px 12px', fontWeight: '600', color: '#0f172a' }}>{payment.received_by}</td>
                  </tr>
                  {payment.notes && (
                    <tr>
                      <td style={{ padding: '8px 12px', fontWeight: '700', color: '#64748b' }}>Notes / Remarks:</td>
                      <td style={{ padding: '8px 12px', color: '#334155' }}>{payment.notes}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* BALANCE SETTLEMENT SNAPSHOT CARD */}
            <div style={{ marginBottom: '16px' }}>
              <span style={{ fontSize: '9px', fontWeight: '900', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '4px' }}>ACCOUNT BALANCE SNAPSHOT</span>
              <div style={{ backgroundColor: '#0f172a', color: '#ffffff', borderRadius: '10px', padding: '12px 14px', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', textAlign: 'center' }}>
                <div>
                  <span style={{ fontSize: '9px', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Total Agreed Price</span>
                  <span style={{ fontSize: '15px', fontWeight: '900', color: '#ffffff' }}>₹{sale.final_amount.toLocaleString('en-IN')}</span>
                </div>
                <div>
                  <span style={{ fontSize: '9px', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Cumulative Paid to Date</span>
                  <span style={{ fontSize: '15px', fontWeight: '900', color: '#34d399' }}>₹{snapshot.totalPaidAfterPayment.toLocaleString('en-IN')}</span>
                </div>
                <div>
                  <span style={{ fontSize: '9px', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Remaining Balance Due</span>
                  <span style={{ fontSize: '15px', fontWeight: '900', color: snapshot.remainingBalanceAfterPayment > 0 ? '#f87171' : '#34d399' }}>
                    ₹{snapshot.remainingBalanceAfterPayment.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>

            {/* SIGNATURES & FOOTER */}
            <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid #e2e8f0', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', textAlign: 'center', fontSize: '10px', fontWeight: '600', color: '#475569' }}>
              <div>
                <div style={{ height: '32px', borderBottom: '1px dashed #94a3b8', marginBottom: '4px' }} />
                <p style={{ margin: 0 }}>Customer Signature</p>
              </div>
              <div>
                <div style={{ height: '32px', borderBottom: '1px dashed #94a3b8', marginBottom: '4px' }} />
                <p style={{ margin: 0 }}>Authorized Cashier / Dealership Signatory</p>
              </div>
            </div>

            {/* Bottom Notice */}
            <div style={{ marginTop: '16px', textAlign: 'center', fontSize: '9px', color: '#94a3b8', fontWeight: '500' }}>
              This is an official payment receipt issued by {businessSettings?.business_name || 'Inventory Pro'}. All payments are non-refundable unless specified.
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default ReceiptPDFModal;
