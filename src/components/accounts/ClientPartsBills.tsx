import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Plus, Wrench } from 'lucide-react';
import { partsBillService } from '../../services/partsBillService';
import { Card, CardContent } from '../ui/Card';
import { PartsBillFormModal } from './PartsBillFormModal';
import { PartsBillStatusBadge } from './PartsBillStatusBadge';
import type { Client } from '../../types';

const inr = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

/** Parts and repair charges on a client's account, shown on their profile. */
export const ClientPartsBills: React.FC<{ client: Client }> = ({ client }) => {
  const navigate = useNavigate();
  const [isFormOpen, setIsFormOpen] = useState(false);

  const { data: bills = [] } = useQuery({
    queryKey: ['parts-bills', { clientId: client.id }],
    queryFn: () => partsBillService.list({ clientId: client.id })
  });

  const balanceDue = bills
    .filter(b => b.status !== 'Cancelled')
    .reduce((sum, b) => sum + b.remaining_balance, 0);

  return (
    <Card className="bg-card-bg border-border-custom">
      <CardContent className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-primary-accent" />
            <h3 className="text-sm font-bold text-text-primary">Parts & Repair Bills</h3>
            {balanceDue > 0 && (
              <span className="text-[10px] font-bold text-rose-400 bg-rose-500/10 border border-rose-500/30 px-2 py-0.5 rounded-full">
                {inr(balanceDue)} due
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsFormOpen(true)}
            className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-primary-accent/10 text-primary-accent border border-primary-accent/30 hover:bg-primary-accent/20 transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Parts / Repair Bill
          </button>
        </div>

        {bills.length === 0 ? (
          <p className="text-xs text-text-secondary">No parts or repair charges on this account.</p>
        ) : (
          <div className="space-y-2">
            {bills.map(bill => (
              <button
                key={bill.id}
                type="button"
                onClick={() => navigate(`/accounts/parts/${bill.id}`)}
                className="w-full flex flex-wrap items-center justify-between gap-3 p-3 bg-secondary-bg border border-border-custom hover:border-primary-accent/40 rounded-xl transition-all cursor-pointer text-left"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-text-primary truncate">{bill.items.map(i => i.description).join(', ')}</p>
                  <p className="text-[10px] text-text-secondary font-mono">
                    {bill.bill_number} • {new Date(bill.bill_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-bold text-text-primary">{inr(bill.final_amount)}</span>
                  <PartsBillStatusBadge status={bill.status} />
                  <ChevronRight className="h-4 w-4 text-text-secondary" />
                </div>
              </button>
            ))}
          </div>
        )}
      </CardContent>

      {isFormOpen && (
        <PartsBillFormModal
          client={client}
          onClose={() => setIsFormOpen(false)}
          onCreated={(bill, payment) => navigate(`/accounts/parts/${bill.id}${payment ? `?slip=${payment.id}` : ''}`)}
        />
      )}
    </Card>
  );
};

export default ClientPartsBills;
