import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import type { SaleWithDetails } from '../types';

/**
 * Downloads an HTML element as an A4 PDF document client-side.
 * Uses an off-screen isolated DOM container to guarantee zero application UI capture.
 * Strictly READ-ONLY (no API requests, no database side-effects).
 */
export const downloadElementAsPDF = async (
  elementId: string,
  filename: string
): Promise<void> => {
  const sourceElement = document.getElementById(elementId);
  if (!sourceElement) {
    throw new Error(`Element #${elementId} not found for PDF export.`);
  }

  // 1. Create an isolated off-screen container on document body
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '794px'; // 210mm at 96 DPI
  container.style.backgroundColor = '#ffffff';
  container.style.zIndex = '-9999';

  // 2. Clone the target element into the isolated container
  const cloned = sourceElement.cloneNode(true) as HTMLElement;
  cloned.style.width = '794px';
  cloned.style.margin = '0';
  cloned.style.boxShadow = 'none';
  cloned.style.transform = 'none';
  container.appendChild(cloned);
  document.body.appendChild(container);

  try {
    // 3. Render canvas strictly from the isolated element clone with OKLCH fallback handler
    const canvas = await html2canvas(cloned, {
      scale: 2, // High DPI resolution
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
      windowWidth: 794,
      onclone: (clonedDoc) => {
        // Sanitize all inline styles in the cloned document to remove any oklch color references
        const allElements = clonedDoc.querySelectorAll('*');
        allElements.forEach((el) => {
          const htmlEl = el as HTMLElement;
          if (htmlEl.style) {
            if (htmlEl.style.backgroundColor && htmlEl.style.backgroundColor.includes('oklch')) {
              htmlEl.style.backgroundColor = '#ffffff';
            }
            if (htmlEl.style.color && htmlEl.style.color.includes('oklch')) {
              htmlEl.style.color = '#0f172a';
            }
            if (htmlEl.style.borderColor && htmlEl.style.borderColor.includes('oklch')) {
              htmlEl.style.borderColor = '#e2e8f0';
            }
          }
        });
      }
    });

    // JPEG keeps a page around a few hundred KB, small enough to send on WhatsApp
    const imgData = canvas.toDataURL('image/jpeg', 0.9);
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pdfWidth = 210; // A4 width in mm
    const pdfHeight = 297; // A4 height in mm
    const imgHeight = (canvas.height * pdfWidth) / canvas.width;
    let heightLeft = imgHeight;
    let position = 0;

    // First A4 page
    pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, imgHeight);
    heightLeft -= pdfHeight;

    // Additional pages ONLY if content genuinely overflows 1 page (> 3mm margin)
    while (heightLeft > 3) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, imgHeight);
      heightLeft -= pdfHeight;
    }

    pdf.save(filename);
  } finally {
    // Clean up container
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }
};

/**
 * Opens browser print dialog for a specific printable HTML element.
 * Uses a dedicated, isolated print iframe to guarantee zero application UI print.
 * Strictly READ-ONLY.
 */
export const printElement = (elementId: string): void => {
  const sourceElement = document.getElementById(elementId);
  if (!sourceElement) {
    console.error(`Print element #${elementId} not found.`);
    return;
  }

  // Create isolated hidden iframe for printing
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  // Write clean document into iframe
  doc.open();
  doc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Print Document</title>
        <style>
          @page { size: A4; margin: 8mm; }
          *, *:before, *:after { box-sizing: border-box; }
          body {
            margin: 0;
            padding: 0;
            background: #ffffff;
            color: #0f172a;
            font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            font-size: 11px;
            line-height: 1.4;
          }
          .no-print { display: none !important; }
          table { width: 100%; border-collapse: collapse; }
          img { max-width: 100%; height: auto; }
        </style>
      </head>
      <body>
        ${sourceElement.outerHTML}
      </body>
    </html>
  `);
  doc.close();

  // Trigger print dialog once loaded
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (document.body.contains(iframe)) {
        document.body.removeChild(iframe);
      }
    }, 1000);
  }, 300);
};

/**
 * Calculates receipt payment balance snapshot before and after a specific payment.
 */
export const computeReceiptBalanceSnapshot = (
  sale: SaleWithDetails,
  paymentId: string
) => {
  const payments = sale.payments || [];
  
  // Sort payments chronologically
  const sorted = [...payments].sort(
    (a, b) => new Date(a.payment_date).getTime() - new Date(b.payment_date).getTime()
  );

  let totalPaidAfterPayment = 0;
  let totalPaidBeforePayment = 0;
  let found = false;

  for (const p of sorted) {
    if (!found) {
      totalPaidAfterPayment += Number(p.amount) || 0;
      if (p.id === paymentId) {
        found = true;
      } else {
        totalPaidBeforePayment += Number(p.amount) || 0;
      }
    }
  }

  // If for any reason payment wasn't in array (e.g. single payment object passed)
  if (!found) {
    totalPaidAfterPayment = sale.total_paid;
    totalPaidBeforePayment = Math.max(0, sale.total_paid - (Number(sale.payments?.find(p => p.id === paymentId)?.amount) || 0));
  }

  const remainingBalanceAfterPayment = Math.max(0, sale.final_amount - totalPaidAfterPayment);

  return {
    totalPaidBeforePayment,
    totalPaidAfterPayment,
    remainingBalanceAfterPayment
  };
};
