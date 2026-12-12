import React, { useState } from 'react';
import { Download, Printer, X, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { downloadElementAsPDF, printElement } from '../../utils/pdfGenerator';
import type { SaleWithDetails } from '../../types';
import type { BusinessSettings } from '../../services/settingsService';

interface InvoicePDFModalProps {
  sale: SaleWithDetails;
  businessSettings?: BusinessSettings | null;
  onClose: () => void;
}

export const InvoicePDFModal: React.FC<InvoicePDFModalProps> = ({
  sale,
  businessSettings,
  onClose
}) => {
  const [isExporting, setIsExporting] = useState(false);

  const handleDownload = async () => {
    setIsExporting(true);
    try {
      await downloadElementAsPDF('printable-invoice-document', `Invoice_${sale.invoice_number}.pdf`);
      toast.success(`Invoice ${sale.invoice_number} downloaded successfully!`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to generate Invoice PDF');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    printElement('printable-invoice-document');
  };

  const isCancelled = sale.status === 'Cancelled';

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto animate-fade-in print:p-0 print:bg-white print:static">
      <div className="bg-card-bg border border-border-custom rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden print:border-none print:shadow-none print:max-w-none print:max-h-none print:w-full print:rounded-none">
        
        {/* Screen Header Controls (Hidden during print) */}
        <div className="p-4 bg-secondary-bg border-b border-border-custom flex items-center justify-between shrink-0 print:hidden">
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-sm text-primary-accent">{sale.invoice_number}</span>
            <span className="text-xs text-text-secondary">• Sales Invoice PDF Preview</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownload}
              disabled={isExporting}
              className="px-3.5 py-1.5 bg-primary-accent hover:bg-blue-600 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              Download Invoice PDF
            </button>
            <button
              onClick={handlePrint}
              className="px-3.5 py-1.5 bg-card-bg hover:bg-secondary-bg text-text-primary border border-border-custom rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Invoice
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
            id="printable-invoice-document"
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
            {/* CANCELLED WATERMARK / STAMP */}
            {isCancelled && (
              <div
                style={{
                  position: 'absolute',
                  top: '30%',
                  left: '50%',
                  transform: 'translate(-50%, -50%) rotate(-12deg)',
                  border: '6px solid rgba(220, 38, 38, 0.3)',
                  color: 'rgba(220, 38, 38, 0.3)',
                  fontSize: '44px',
                  fontWeight: '900',
                  letterSpacing: '4px',
                  textTransform: 'uppercase',
                  padding: '12px 28px',
                  borderRadius: '16px',
                  pointerEvents: 'none',
                  userSelect: 'none'
                }}
              >
                CANCELLED
              </div>
            )}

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

              {/* Invoice Title & Meta */}
              <div style={{ textAlign: 'right' }}>
                <span style={{ display: 'inline-block', backgroundColor: '#0f172a', color: '#ffffff', fontSize: '10px', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '1.5px', padding: '3px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                  VEHICLE SALE INVOICE
                </span>
                <p style={{ fontFamily: 'monospace', fontWeight: '900', fontSize: '16px', color: '#0f172a', margin: 0 }}>{sale.invoice_number}</p>
                <p style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', margin: '2px 0 0 0' }}>
                  Date: {new Date(sale.sale_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
                {sale.due_date && (
                  <p style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', margin: '2px 0 0 0' }}>
                    Due Date: {new Date(sale.due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                )}
              </div>
            </div>

            {/* CUSTOMER & VEHICLE DETAILS GRID */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
              {/* Customer Box */}
              <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px' }}>
                <span style={{ fontSize: '9px', fontWeight: '900', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '4px' }}>BILL TO (CUSTOMER)</span>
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

            {/* PRICING BREAKDOWN TABLE */}
            <div style={{ marginBottom: '16px' }}>
              <span style={{ fontSize: '9px', fontWeight: '900', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '4px' }}>FINANCIAL PRICING BREAKDOWN</span>
              <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
                <thead>
                  <tr style={{ backgroundColor: '#0f172a', color: '#ffffff', fontSize: '10px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    <th style={{ padding: '8px 12px', textAlign: 'left' }}>Description</th>
                    <th style={{ padding: '8px 12px', textAlign: 'right' }}>Amount (₹)</th>
                  </tr>
                </thead>
                <tbody style={{ fontWeight: '500' }}>
                  <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '8px 12px', fontWeight: '700', color: '#0f172a' }}>
                      Vehicle Base Price ({sale.car_brand} {sale.car_model})
                    </td>
                    <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: '700', color: '#0f172a' }}>
                      ₹{sale.sale_amount.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  {sale.discount_amount > 0 && (
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '8px 12px', color: '#059669', fontWeight: '700' }}>
                        Dealership Special Discount / Subsidy
                      </td>
                      <td style={{ padding: '8px 12px', textAlign: 'right', color: '#059669', fontWeight: '700' }}>
                        - ₹{sale.discount_amount.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  )}
                  <tr style={{ backgroundColor: '#f1f5f9', color: '#0f172a', fontWeight: '900', fontSize: '12px' }}>
                    <td style={{ padding: '10px 12px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Agreed Final Price</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', fontSize: '14px', color: '#0f172a' }}>
                      ₹{sale.final_amount.toLocaleString('en-IN')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* PAYMENT SETTLEMENT LEDGER & SUMMARY */}
            <div style={{ marginBottom: '16px' }}>
              <span style={{ fontSize: '9px', fontWeight: '900', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '4px' }}>PAYMENT INSTALLMENT LEDGER</span>
              {sale.payments && sale.payments.length > 0 ? (
                <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden', marginBottom: '12px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', fontSize: '9px', fontWeight: '900', color: '#64748b', textTransform: 'uppercase' }}>
                      <th style={{ padding: '6px 10px', textAlign: 'left' }}>Receipt #</th>
                      <th style={{ padding: '6px 10px', textAlign: 'left' }}>Date</th>
                      <th style={{ padding: '6px 10px', textAlign: 'left' }}>Method</th>
                      <th style={{ padding: '6px 10px', textAlign: 'left' }}>Reference / UTR</th>
                      <th style={{ padding: '6px 10px', textAlign: 'right' }}>Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody style={{ fontSize: '11px', fontWeight: '600' }}>
                    {sale.payments.map(p => (
                      <tr key={p.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '6px 10px', fontFamily: 'monospace', fontWeight: '700', color: '#0f172a' }}>{p.receipt_number}</td>
                        <td style={{ padding: '6px 10px', color: '#334155' }}>{new Date(p.payment_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                        <td style={{ padding: '6px 10px', color: '#334155' }}>{p.payment_method}</td>
                        <td style={{ padding: '6px 10px', fontFamily: 'monospace', color: '#475569' }}>{p.transaction_reference || '—'}</td>
                        <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: '800', color: '#059669' }}>₹{p.amount.toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div style={{ padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', textAlign: 'center', color: '#64748b', fontWeight: '500', marginBottom: '12px', fontSize: '11px' }}>
                  No payment receipts logged for this sale invoice yet.
                </div>
              )}

              {/* Settlement Totals Card */}
              <div style={{ backgroundColor: '#0f172a', color: '#ffffff', borderRadius: '10px', padding: '12px 14px', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', textAlign: 'center' }}>
                <div>
                  <span style={{ fontSize: '9px', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Total Agreed Price</span>
                  <span style={{ fontSize: '15px', fontWeight: '900', color: '#ffffff' }}>₹{sale.final_amount.toLocaleString('en-IN')}</span>
                </div>
                <div>
                  <span style={{ fontSize: '9px', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Total Collected</span>
                  <span style={{ fontSize: '15px', fontWeight: '900', color: '#34d399' }}>₹{sale.total_paid.toLocaleString('en-IN')}</span>
                </div>
                <div>
                  <span style={{ fontSize: '9px', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Remaining Due</span>
                  <span style={{ fontSize: '15px', fontWeight: '900', color: sale.remaining_balance > 0 ? '#f87171' : '#34d399' }}>
                    ₹{sale.remaining_balance.toLocaleString('en-IN')}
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
                <p style={{ margin: 0 }}>Authorized Dealership Signatory</p>
              </div>
            </div>

            {/* Bottom Notice */}
            <div style={{ marginTop: '16px', textAlign: 'center', fontSize: '9px', color: '#94a3b8', fontWeight: '500' }}>
              This is a computer-generated dealership document. Thank you for doing business with {businessSettings?.business_name || 'Inventory Pro'}.
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default InvoicePDFModal;
