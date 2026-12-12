import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Loader2, Plus, Search, Wrench } from 'lucide-react';
import { partsBillService } from '../../services/partsBillService';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { PartsBillFormModal } from './PartsBillFormModal';
import { PartsBillStatusBadge } from './PartsBillStatusBadge';
import type { SaleStatus } from '../../types';

interface PartsBillsTabProps {
  startDate?: string;
  endDate?: string;
}

const inr = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

export const PartsBillsTab: React.FC<PartsBillsTabProps> = ({ startDate, endDate }) => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);

  const { data: allBills, isLoading, isError } = useQuery({
    queryKey: ['parts-bills', { startDate, endDate }],
    queryFn: () => partsBillService.list({ startDate, endDate })
  });

  const summary = useMemo(() => {
    const active = (allBills || []).filter(b => b.status !== 'Cancelled');
    return {
      count: active.length,
      billed: active.reduce((sum, b) => sum + b.final_amount, 0),
      collected: active.reduce((sum, b) => sum + b.total_paid, 0),
      outstanding: active.reduce((sum, b) => sum + b.remaining_balance, 0)
    };
  }, [allBills]);

  const bills = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (allBills || []).filter(b => {
      if (status && b.status !== (status as SaleStatus)) return false;
      if (!term) return true;
      return (
        b.bill_number.toLowerCase().includes(term) ||
        b.customer_name.toLowerCase().includes(term) ||
        (b.customer_phone || '').includes(term) ||
        (b.vehicle_details || '').toLowerCase().includes(term) ||
        b.items.some(i => i.description.toLowerCase().includes(term))
      );
    });
  }, [allBills, search, status]);

  const cards = [
    { label: 'Total Billed', value: inr(summary.billed), note: `${summary.count} active bill${summary.count === 1 ? '' : 's'}`, color: 'text-text-primary' },
    { label: 'Collected', value: inr(summary.collected), note: 'Payments received', color: 'text-emerald-400' },
    { label: 'Balance Due', value: inr(summary.outstanding), note: 'Still to collect', color: 'text-rose-400' }
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {cards.map(card => (
          <Card key={card.label} className="bg-card-bg border border-border-custom/80 p-4">
            <p className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">{card.label}</p>
            <p className={`text-2xl font-black mt-1 ${card.color}`}>{card.value}</p>
            <p className="text-[11px] text-text-secondary mt-1">{card.note}</p>
          </Card>
        ))}
      </div>

      <Card className="bg-card-bg border border-border-custom/80 p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search bill #, customer, phone, vehicle, part..."
              aria-label="Search parts and repair bills"
              className="w-full h-10 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl pl-9 pr-3 text-xs text-text-primary outline-none transition-all"
            />
          </div>
          <select
            value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label="Filter by payment status"
            className="h-10 bg-secondary-bg border border-border-custom rounded-xl px-3 text-xs text-text-primary outline-none cursor-pointer"
          >
            <option value="">All Payment Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Partial">Partial</option>
            <option value="Paid">Paid</option>
            <option value="Overdue">Overdue</option>
            <option value="Cancelled">Cancelled</option>
          </select>
          <Button
            variant="primary"
            onClick={() => setIsFormOpen(true)}
            className="font-bold text-xs cursor-pointer shrink-0"
            leftIcon={<Plus className="h-4 w-4" />}
          >
            New Parts / Repair Bill
          </Button>
        </div>
      </Card>

      <Card className="bg-card-bg border border-border-custom/80 overflow-hidden">
        {isLoading ? (
          <div className="py-16 text-center text-text-secondary text-xs">
            <Loader2 className="h-6 w-6 animate-spin mx-auto text-primary-accent mb-2" />
            Loading bills...
          </div>
        ) : isError ? (
          <div className="py-16 text-center text-xs text-rose-400">Could not load bills. Please try again.</div>
        ) : bills.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <Wrench className="h-8 w-8 mx-auto text-text-secondary" />
            <p className="text-xs text-text-secondary">
              {(allBills || []).length === 0 ? 'No parts or repair bills yet.' : 'No bills match your search.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-secondary-bg/50 border-b border-border-custom text-[10px] font-bold text-text-secondary uppercase tracking-wider">
                <tr>
                  <th className="p-3">Bill #</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Items</th>
                  <th className="p-3">Date</th>
                  <th className="p-3 text-right">Total</th>
                  <th className="p-3 text-right">Collected</th>
                  <th className="p-3 text-right">Balance</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {bills.map(bill => (
                  <tr key={bill.id} className="border-b border-border-custom/60 hover:bg-secondary-bg/40 transition-colors">
                    <td className="p-3 font-mono font-bold text-primary-accent whitespace-nowrap">{bill.bill_number}</td>
                    <td className="p-3">
                      <p className="font-bold text-text-primary whitespace-nowrap">{bill.customer_name}</p>
                      <p className="text-[10px] text-text-secondary">
                        {bill.client_id ? bill.customer_phone : `Walk-in${bill.customer_phone ? ` • ${bill.customer_phone}` : ''}`}
                      </p>
                    </td>
                    <td className="p-3 max-w-[200px] truncate text-text-secondary" title={bill.items.map(i => i.description).join(', ')}>
                      {bill.items.map(i => i.description).join(', ')}
                    </td>
                    <td className="p-3 whitespace-nowrap text-text-secondary">
                      {new Date(bill.bill_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="p-3 text-right font-bold text-text-primary">{inr(bill.final_amount)}</td>
                    <td className="p-3 text-right font-bold text-emerald-400">{inr(bill.total_paid)}</td>
                    <td className="p-3 text-right font-bold text-rose-400">{inr(bill.remaining_balance)}</td>
                    <td className="p-3"><PartsBillStatusBadge status={bill.status} /></td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => navigate(`/accounts/parts/${bill.id}`)}
                        className="text-[11px] font-bold text-primary-accent cursor-pointer"
                      >
                        Open
                      </button>
                      {bill.status !== 'Paid' && bill.status !== 'Cancelled' && (
                        <button
                          onClick={() => navigate(`/accounts/parts/${bill.id}?pay=1`)}
                          className="text-[11px] font-bold text-emerald-400 cursor-pointer ml-3"
                        >
                          Pay
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {isFormOpen && (
        <PartsBillFormModal
          onClose={() => setIsFormOpen(false)}
          onCreated={(bill, payment) => navigate(`/accounts/parts/${bill.id}${payment ? `?slip=${payment.id}` : ''}`)}
        />
      )}
    </div>
  );
};

export default PartsBillsTab;
