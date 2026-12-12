import React from 'react';
import type { SaleStatus } from '../../types';

const STATUS_STYLES: Record<SaleStatus, string> = {
  Paid: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  Partial: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  Pending: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  Overdue: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
  Cancelled: 'bg-secondary-bg text-slate-400 border-border-custom'
};

export const PartsBillStatusBadge: React.FC<{ status: SaleStatus }> = ({ status }) => (
  <span className={`inline-block text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${STATUS_STYLES[status]}`}>
    {status}
  </span>
);

export default PartsBillStatusBadge;
