import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Receipt,
  IndianRupee,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Clock,
  Search,
  Calendar,
  Eye,
  CreditCard,
  FileSpreadsheet,
  X,
  Loader2,
  Download,
  ArrowUpDown,
  Car,
  Wrench
} from 'lucide-react';
import toast from 'react-hot-toast';

import { accountService } from '../services/accountService';
import { settingsService } from '../services/settingsService';
import { InvoicePDFModal } from '../components/accounts/InvoicePDFModal';
import { PartsBillsTab } from '../components/accounts/PartsBillsTab';
import { Button } from '../components/ui/Button';
import { Card, CardHeader, CardContent } from '../components/ui/Card';
import type { SaleWithDetails, SaleStatus, PaymentMethod } from '../types';
import { exportSalesToCSV, exportPaymentsToCSV, exportFinancialReportToCSV } from '../utils/csvExporter';
import { localDateStr } from '../utils/date';
import { invalidateSalesAndStock } from '../utils/invalidateQueries';

export const Accounts: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Invoice PDF Preview Modal state
  const [pdfModalSale, setPdfModalSale] = useState<SaleWithDetails | null>(null);

  // Active Tab: 'invoices' | 'outstanding' | 'reporting'
  const [activeTab, setActiveTab] = useState<'invoices' | 'parts' | 'outstanding' | 'reporting'>('invoices');

  // Period Filter: 'all' | 'month' | 'year'
  const [periodFilter, setPeriodFilter] = useState<'all' | 'month' | 'year'>('all');

  // Search & Filter states for Invoices Tab
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  // Outstanding Balances Tab Filters & Sorting
  const [outstandingSearch, setOutstandingSearch] = useState('');
  const [outstandingStatusFilter, setOutstandingStatusFilter] = useState<'all' | 'overdue' | 'due_soon' | 'partial' | 'pending'>('all');
  const [outstandingSort, setOutstandingSort] = useState<'default' | 'dueDate' | 'balance' | 'client' | 'invoice'>('default');

  // Record Payment Modal State
  const [paymentModalSale, setPaymentModalSale] = useState<SaleWithDetails | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentDate, setPaymentDate] = useState<string>(localDateStr());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [transactionRef, setTransactionRef] = useState<string>('');
  const [paymentNotes, setPaymentNotes] = useState<string>('');

  // Fetch Business Settings
  const { data: businessSettings } = useQuery({
    queryKey: ['business-settings'],
    queryFn: () => settingsService.getBusinessSettings()
  });

  // Queries
  // Date range from the period buttons, or the custom dates when "All Time" is selected
  const { rangeStart, rangeEnd } = useMemo(() => {
    const now = new Date();
    if (periodFilter === 'month') {
      return {
        rangeStart: localDateStr(new Date(now.getFullYear(), now.getMonth(), 1)),
        rangeEnd: localDateStr(new Date(now.getFullYear(), now.getMonth() + 1, 0))
      };
    }
    if (periodFilter === 'year') {
      return {
        rangeStart: localDateStr(new Date(now.getFullYear(), 0, 1)),
        rangeEnd: localDateStr(new Date(now.getFullYear(), 11, 31))
      };
    }
    return { rangeStart: startDate || undefined, rangeEnd: endDate || undefined };
  }, [periodFilter, startDate, endDate]);

  const { data: salesResult, isLoading: isSalesLoading } = useQuery({
    queryKey: ['sales-list', statusFilter, searchQuery, rangeStart, rangeEnd, currentPage],
    queryFn: () => accountService.getSales(
      {
        status: statusFilter !== 'all' ? (statusFilter as SaleStatus) : undefined,
        search: searchQuery,
        startDate: rangeStart,
        endDate: rangeEnd
      },
      'newest',
      currentPage,
      500
    )
  });

  const { data: summary } = useQuery({
    queryKey: ['account-summary', rangeStart, rangeEnd],
    queryFn: () => accountService.getAccountSummary({ startDate: rangeStart, endDate: rangeEnd })
  });

  const { data: rawOutstandingSales, isLoading: isOutstandingLoading } = useQuery({
    queryKey: ['outstanding-sales'],
    queryFn: () => accountService.getOutstandingSales()
  });

  const { data: monthlySummary } = useQuery({
    queryKey: ['monthly-summary'],
    queryFn: () => accountService.getMonthlySalesSummary()
  });

  const { data: yearlySummary } = useQuery({
    queryKey: ['yearly-summary'],
    queryFn: () => accountService.getYearlySalesSummary()
  });

  const { data: allPayments } = useQuery({
    queryKey: ['all-payments-ledger'],
    queryFn: () => accountService.getAllPayments()
  });

  const { data: breakdowns } = useQuery({
    queryKey: ['financial-breakdowns', rangeStart, rangeEnd],
    queryFn: () => accountService.getFinancialBreakdowns({ startDate: rangeStart, endDate: rangeEnd })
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
      toast.success('Payment receipt recorded successfully!');
      setPaymentModalSale(null);
      setPaymentAmount('');
      setTransactionRef('');
      setPaymentNotes('');
      invalidateSalesAndStock(queryClient);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to record payment');
    }
  });

  // Open Payment Modal Handler
  const handleOpenPaymentModal = (sale: SaleWithDetails) => {
    setPaymentModalSale(sale);
    setPaymentAmount(sale.remaining_balance > 0 ? String(sale.remaining_balance) : '');
    setPaymentDate(localDateStr());
    setPaymentMethod('Cash');
    setTransactionRef('');
    setPaymentNotes('');
  };

  // Submit Payment Handler
  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalSale) return;

    const amt = parseFloat(paymentAmount);
    if (isNaN(amt) || amt <= 0) {
      toast.error('Please enter a valid payment amount greater than 0.');
      return;
    }
    if (amt > paymentModalSale.remaining_balance + 0.01) {
      toast.error(`Payment amount (₹${amt.toLocaleString()}) cannot exceed remaining balance (₹${paymentModalSale.remaining_balance.toLocaleString()}).`);
      return;
    }

    createPaymentMutation.mutate({
      sale_id: paymentModalSale.id,
      amount: amt,
      payment_method: paymentMethod,
      payment_date: paymentDate,
      transaction_reference: transactionRef.trim() || null,
      notes: paymentNotes.trim() || null
    });
  };

  // Filter & Sort Outstanding Balances List
  const filteredOutstandingSales = useMemo(() => {
    if (!rawOutstandingSales) return [];

    const todayStr = localDateStr();
    const today = new Date(`${todayStr}T00:00:00`);
    const next7Days = localDateStr(new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000));

    return rawOutstandingSales
      .filter(s => {
        // Search Filter
        if (outstandingSearch.trim()) {
          const q = outstandingSearch.toLowerCase();
          const matchInvoice = s.invoice_number.toLowerCase().includes(q);
          const matchClient = s.client_name.toLowerCase().includes(q) || (s.client_phone && s.client_phone.includes(q));
          const matchChassis = s.chassis_number.toLowerCase().includes(q);
          const matchVehicle = `${s.car_brand} ${s.car_model}`.toLowerCase().includes(q);
          if (!matchInvoice && !matchClient && !matchChassis && !matchVehicle) return false;
        }

        // Sub-filter Pills
        if (outstandingStatusFilter === 'overdue') {
          return s.status === 'Overdue' || (Boolean(s.due_date) && s.due_date! < todayStr);
        }
        if (outstandingStatusFilter === 'due_soon') {
          if (!s.due_date) return false;
          return s.due_date >= todayStr && s.due_date <= next7Days;
        }
        if (outstandingStatusFilter === 'partial') {
          return s.status === 'Partial';
        }
        if (outstandingStatusFilter === 'pending') {
          return s.status === 'Pending';
        }

        return true;
      })
      .sort((a, b) => {
        if (outstandingSort === 'dueDate') {
          return new Date(a.due_date || '9999-12-31').getTime() - new Date(b.due_date || '9999-12-31').getTime();
        }
        if (outstandingSort === 'balance') {
          return b.remaining_balance - a.remaining_balance;
        }
        if (outstandingSort === 'client') {
          return a.client_name.localeCompare(b.client_name);
        }
        if (outstandingSort === 'invoice') {
          return a.invoice_number.localeCompare(b.invoice_number);
        }

        // Default sorting: Overdue first (highest days_overdue), then earliest due date
        if (a.days_overdue !== b.days_overdue) {
          return b.days_overdue - a.days_overdue;
        }
        return new Date(a.due_date || '9999-12-31').getTime() - new Date(b.due_date || '9999-12-31').getTime();
      });
  }, [rawOutstandingSales, outstandingSearch, outstandingStatusFilter, outstandingSort]);

  // CSV Export Handlers
  const handleExportSalesCSV = () => {
    if (!salesList || salesList.length === 0) {
      toast.error('No sales data available to export.');
      return;
    }
    exportSalesToCSV(salesList, `Sales_Ledger_${periodFilter.toUpperCase()}.csv`);
    toast.success('Sales ledger CSV exported!');
  };

  const handleExportOutstandingCSV = () => {
    if (!filteredOutstandingSales || filteredOutstandingSales.length === 0) {
      toast.error('No outstanding balances data to export.');
      return;
    }
    exportSalesToCSV(filteredOutstandingSales, `Outstanding_Balances_${outstandingStatusFilter.toUpperCase()}.csv`);
    toast.success('Outstanding balances CSV exported!');
  };

  const handleExportPaymentsCSV = () => {
    if (!allPayments || allPayments.length === 0 || !salesList) {
      toast.error('No payment receipts available to export.');
      return;
    }
    exportPaymentsToCSV(allPayments, salesList, 'Payment_Receipts_Ledger.csv');
    toast.success('Payment receipts ledger CSV exported!');
  };

  const handleExportReportCSV = () => {
    if (!summary || !breakdowns) {
      toast.error('Financial summary report data is loading.');
      return;
    }
    exportFinancialReportToCSV(summary, breakdowns.modelBreakdown, breakdowns.methodBreakdown, periodFilter.toUpperCase());
    toast.success('Dealership Financial Performance Report exported!');
  };

  // Status Badge Helper
  const getStatusBadge = (status: SaleStatus) => {
    switch (status) {
      case 'Paid':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="h-3 w-3" /> Paid
          </span>
        );
      case 'Partial':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/30">
            <Clock className="h-3 w-3" /> Partial
          </span>
        );
      case 'Pending':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30">
            <Clock className="h-3 w-3" /> Pending
          </span>
        );
      case 'Overdue':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/30 animate-pulse">
            <AlertCircle className="h-3 w-3" /> Overdue
          </span>
        );
      case 'Cancelled':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full bg-secondary-bg text-slate-400 border border-border-custom">
            <X className="h-3 w-3" /> Cancelled
          </span>
        );
      default:
        return null;
    }
  };

  const salesList = salesResult?.data || [];
  const totalSalesCount = salesResult?.total || 0;

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-custom/60 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-primary-accent/10 border border-primary-accent/30 text-primary-accent rounded-xl">
              <Receipt className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-text-primary">Accounts & Financial Ledger</h1>
              <p className="text-xs text-text-secondary">
                Track vehicle sale invoices, payment installments, outstanding balances, and financial performance.
              </p>
            </div>
          </div>
        </div>

        {/* Period Filter Toggles */}
        <div className="flex items-center gap-1 bg-secondary-bg/80 border border-border-custom p-1 rounded-xl shrink-0">
          <button
            onClick={() => setPeriodFilter('all')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              periodFilter === 'all'
                ? 'bg-primary-accent text-white shadow-sm'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            All Time
          </button>
          <button
            onClick={() => setPeriodFilter('month')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              periodFilter === 'month'
                ? 'bg-primary-accent text-white shadow-sm'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            This Month
          </button>
          <button
            onClick={() => setPeriodFilter('year')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              periodFilter === 'year'
                ? 'bg-primary-accent text-white shadow-sm'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            This Year
          </button>
        </div>
      </div>

      {/* Info Notice Banner */}
      <div className="p-3.5 bg-primary-accent/10 border border-primary-accent/30 rounded-xl flex items-start gap-3 text-xs text-text-primary">
        <AlertCircle className="h-4 w-4 text-primary-accent shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-primary-accent">Automated Sales Creation:</span> Vehicle sales invoices are automatically generated when a client reaches <span className="font-semibold text-emerald-400">Delivered</span> status in the CRM. You can record payment receipts, track installment balances, and export financial spreadsheets below.
        </div>
      </div>

      {/* Financial Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Sales Card */}
        <Card className="bg-card-bg border border-border-custom/80 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 text-blue-500/10">
            <IndianRupee className="h-16 w-16" />
          </div>
          <CardContent className="p-5">
            <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">Total Sales Volume</span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-text-primary">
                ₹{(summary?.total_sales_amount || 0).toLocaleString('en-IN')}
              </span>
            </div>
            <p className="text-[11px] text-text-secondary mt-1">
              From <span className="font-bold text-text-primary">{summary?.sales_count || 0}</span> non-cancelled vehicle sales
            </p>
          </CardContent>
        </Card>

        {/* Total Collected Card */}
        <Card className="bg-card-bg border border-border-custom/80 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 text-emerald-500/10">
            <TrendingUp className="h-16 w-16" />
          </div>
          <CardContent className="p-5">
            <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">Total Revenue Collected</span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-emerald-400">
                ₹{(summary?.total_collected_amount || 0).toLocaleString('en-IN')}
              </span>
            </div>
            <p className="text-[11px] text-text-secondary mt-1">
              Cleared payment receipts & installments
            </p>
          </CardContent>
        </Card>

        {/* Outstanding Amount Card */}
        <Card className="bg-card-bg border border-border-custom/80 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 text-rose-500/10">
            <AlertCircle className="h-16 w-16" />
          </div>
          <CardContent className="p-5">
            <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">Outstanding Balance</span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-rose-400">
                ₹{(summary?.total_outstanding_amount || 0).toLocaleString('en-IN')}
              </span>
            </div>
            <p className="text-[11px] text-text-secondary mt-1">
              <span className="font-bold text-rose-400">{summary?.overdue_count || 0}</span> overdue • <span className="font-bold text-amber-400">{summary?.partial_count || 0}</span> partial
            </p>
          </CardContent>
        </Card>

        {/* Sales Count Card */}
        <Card className="bg-card-bg border border-border-custom/80 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 text-purple-500/10">
            <Receipt className="h-16 w-16" />
          </div>
          <CardContent className="p-5">
            <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">Completed Sales</span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-text-primary">
                {summary?.sales_count || 0}
              </span>
              <span className="text-xs text-emerald-400 font-bold">
                ({summary?.paid_count || 0} Fully Paid)
              </span>
            </div>
            <p className="text-[11px] text-text-secondary mt-1">
              Active vehicle sales ledger
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-border-custom/60 overflow-x-auto [&>button]:shrink-0">
        <button
          onClick={() => setActiveTab('invoices')}
          className={`pb-3 px-4 text-xs font-bold transition-all relative cursor-pointer ${
            activeTab === 'invoices'
              ? 'text-primary-accent border-b-2 border-primary-accent'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          <span className="flex items-center gap-2">
            <Receipt className="h-4 w-4" /> Sales Invoices ({totalSalesCount})
          </span>
        </button>
        <button
          onClick={() => setActiveTab('parts')}
          className={`pb-3 px-4 text-xs font-bold transition-all relative cursor-pointer ${
            activeTab === 'parts'
              ? 'text-primary-accent border-b-2 border-primary-accent'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          <span className="flex items-center gap-2">
            <Wrench className="h-4 w-4" /> Parts & Repairs
          </span>
        </button>
        <button
          onClick={() => setActiveTab('outstanding')}
          className={`pb-3 px-4 text-xs font-bold transition-all relative cursor-pointer ${
            activeTab === 'outstanding'
              ? 'text-primary-accent border-b-2 border-primary-accent'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-400" /> Outstanding Balances
            {rawOutstandingSales && rawOutstandingSales.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-400 text-[10px] font-extrabold">
                {rawOutstandingSales.length}
              </span>
            )}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('reporting')}
          className={`pb-3 px-4 text-xs font-bold transition-all relative cursor-pointer ${
            activeTab === 'reporting'
              ? 'text-primary-accent border-b-2 border-primary-accent'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          <span className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4" /> Financial Reports
          </span>
        </button>
      </div>

      {/* TAB: PARTS & REPAIR BILLS */}
      {activeTab === 'parts' && <PartsBillsTab startDate={rangeStart} endDate={rangeEnd} />}

      {/* TAB 1: SALES INVOICES */}
      {activeTab === 'invoices' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <Card className="bg-card-bg border border-border-custom/80 p-4">
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
                {/* Search */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary" />
                  <input
                    type="text"
                    placeholder="Search invoice #, client, chassis..."
                    value={searchQuery}
                    onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                    className="w-full h-10 pl-9 pr-4 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-all"
                  />
                </div>

                {/* Status Filter */}
                <div>
                  <select
                    value={statusFilter}
                    onChange={e => { setStatusFilter(e.target.value); setCurrentPage(1); }}
                    className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-all cursor-pointer"
                  >
                    <option value="all">All Payment Statuses</option>
                    <option value="Pending">Pending</option>
                    <option value="Partial">Partial</option>
                    <option value="Paid">Paid</option>
                    <option value="Overdue">Overdue</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>

                {/* Start Date */}
                <div>
                  <input
                    type="date"
                    value={startDate}
                    onChange={e => setStartDate(e.target.value)}
                    className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-all cursor-pointer"
                  />
                </div>

                {/* End Date */}
                <div>
                  <input
                    type="date"
                    value={endDate}
                    onChange={e => setEndDate(e.target.value)}
                    className="w-full h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-all cursor-pointer"
                  />
                </div>
              </div>

              {/* Export Sales CSV Button */}
              <Button
                variant="secondary"
                size="sm"
                onClick={handleExportSalesCSV}
                className="h-10 text-xs font-bold shrink-0 cursor-pointer border border-border-custom hover:bg-secondary-bg"
                leftIcon={<Download className="h-4 w-4 text-emerald-400" />}
              >
                Export Sales CSV
              </Button>
            </div>
          </Card>

          {/* Sales Invoices Table */}
          <Card className="bg-card-bg border border-border-custom/80 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-secondary-bg/80 border-b border-border-custom text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                    <th className="py-3 px-4">Invoice #</th>
                    <th className="py-3 px-4">Client</th>
                    <th className="py-3 px-4">Vehicle Model</th>
                    <th className="py-3 px-4">Chassis #</th>
                    <th className="py-3 px-4">Sale Date</th>
                    <th className="py-3 px-4 text-right">Final Price</th>
                    <th className="py-3 px-4 text-right">Collected</th>
                    <th className="py-3 px-4 text-right">Remaining</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-custom/50">
                  {isSalesLoading ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-text-secondary">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto text-primary-accent mb-2" />
                        Loading sales ledger records...
                      </td>
                    </tr>
                  ) : salesList.length > 0 ? (
                    salesList.map(sale => (
                      <tr key={sale.id} className="hover:bg-secondary-bg/70 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-primary-accent">
                          {sale.invoice_number}
                        </td>
                        <td className="py-3 px-4 font-semibold text-text-primary">
                          {sale.client_name}
                          {sale.client_phone && (
                            <span className="block text-[10px] text-text-secondary font-normal">{sale.client_phone}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-semibold text-text-primary">
                          {sale.car_brand} {sale.car_model}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-text-secondary">
                          {sale.chassis_number}
                        </td>
                        <td className="py-3 px-4 text-text-secondary">
                          {new Date(sale.sale_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </td>
                        <td className="py-3 px-4 text-right font-extrabold text-text-primary">
                          ₹{sale.final_amount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-400">
                          ₹{sale.total_paid.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-rose-400">
                          ₹{sale.remaining_balance.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {getStatusBadge(sale.status)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                          <button
                            onClick={() => setPdfModalSale(sale)}
                            title="Invoice PDF"
                            aria-label="Invoice PDF"
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border-custom bg-card-bg text-primary-accent transition-colors hover:bg-primary-soft"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                          </button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => navigate(`/accounts/${sale.id}`)}
                            className="text-[10px] h-7 px-2.5 font-bold cursor-pointer"
                            leftIcon={<Eye className="h-3 w-3" />}
                          >
                            Details
                          </Button>
                          {sale.status !== 'Paid' && sale.status !== 'Cancelled' && (
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => handleOpenPaymentModal(sale)}
                              className="text-[10px] h-7 px-2.5 font-bold cursor-pointer"
                              leftIcon={<CreditCard className="h-3 w-3" />}
                            >
                              Pay
                            </Button>
                          )}
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-text-secondary">
                        <Receipt className="h-8 w-8 mx-auto text-slate-600 mb-2" />
                        No sales invoices found matching your selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: OUTSTANDING BALANCES */}
      {activeTab === 'outstanding' && (
        <div className="space-y-4">
          {/* Outstanding Filters & Sub-pills Bar */}
          <Card className="bg-card-bg border border-border-custom/80 p-4 space-y-3">
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary" />
                <input
                  type="text"
                  placeholder="Filter outstanding by client, invoice #, vehicle or chassis..."
                  value={outstandingSearch}
                  onChange={e => setOutstandingSearch(e.target.value)}
                  className="w-full h-10 pl-9 pr-4 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-all"
                />
              </div>

              {/* Sort By Dropdown */}
              <div className="flex items-center gap-2">
                <ArrowUpDown className="h-4 w-4 text-text-secondary shrink-0" />
                <select
                  value={outstandingSort}
                  onChange={e => setOutstandingSort(e.target.value as any)}
                  className="h-10 px-3 bg-secondary-bg border border-border-custom focus:border-primary-accent rounded-xl text-xs text-text-primary outline-none transition-all cursor-pointer"
                >
                  <option value="default">Sort: Overdue First (Default)</option>
                  <option value="dueDate">Sort: Earliest Due Date</option>
                  <option value="balance">Sort: Highest Remaining Balance</option>
                  <option value="client">Sort: Client Name (A-Z)</option>
                  <option value="invoice">Sort: Invoice Number</option>
                </select>

                {/* Export CSV */}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleExportOutstandingCSV}
                  className="h-10 text-xs font-bold shrink-0 cursor-pointer border border-border-custom hover:bg-secondary-bg"
                  leftIcon={<Download className="h-4 w-4 text-emerald-400" />}
                >
                  Export CSV
                </Button>
              </div>
            </div>

            {/* Quick Status Sub-filter Pills */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-border-custom/50">
              <button
                onClick={() => setOutstandingStatusFilter('all')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  outstandingStatusFilter === 'all'
                    ? 'bg-primary-accent text-white'
                    : 'bg-secondary-bg text-text-secondary hover:text-text-primary border border-border-custom'
                }`}
              >
                All Outstanding ({rawOutstandingSales?.length || 0})
              </button>
              <button
                onClick={() => setOutstandingStatusFilter('overdue')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  outstandingStatusFilter === 'overdue'
                    ? 'bg-rose-600 text-white'
                    : 'bg-secondary-bg text-rose-400 hover:bg-rose-500/10 border border-border-custom'
                }`}
              >
                Overdue ({rawOutstandingSales?.filter(s => s.status === 'Overdue' || (s.due_date && new Date(s.due_date) < new Date())).length || 0})
              </button>
              <button
                onClick={() => setOutstandingStatusFilter('due_soon')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  outstandingStatusFilter === 'due_soon'
                    ? 'bg-amber-600 text-white'
                    : 'bg-secondary-bg text-amber-400 hover:bg-amber-500/10 border border-border-custom'
                }`}
              >
                Due Soon (Next 7 Days)
              </button>
              <button
                onClick={() => setOutstandingStatusFilter('partial')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  outstandingStatusFilter === 'partial'
                    ? 'bg-blue-600 text-white'
                    : 'bg-secondary-bg text-blue-400 hover:bg-blue-500/10 border border-border-custom'
                }`}
              >
                Partially Paid ({rawOutstandingSales?.filter(s => s.status === 'Partial').length || 0})
              </button>
              <button
                onClick={() => setOutstandingStatusFilter('pending')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  outstandingStatusFilter === 'pending'
                    ? 'bg-amber-600 text-white'
                    : 'bg-secondary-bg text-amber-400 hover:bg-amber-500/10 border border-border-custom'
                }`}
              >
                Pending Payment ({rawOutstandingSales?.filter(s => s.status === 'Pending').length || 0})
              </button>
            </div>
          </Card>

          {/* Outstanding Balances Table */}
          <Card className="bg-card-bg border border-border-custom/80 overflow-hidden">
            <CardHeader className="p-4 border-b border-border-custom flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-rose-400" /> Pending & Overdue Customer Balances ({filteredOutstandingSales.length})
                </h2>
                <p className="text-[11px] text-text-secondary">
                  High-priority list of vehicle sales requiring payment collection.
                </p>
              </div>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-secondary-bg/80 border-b border-border-custom text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                    <th className="py-3 px-4">Client</th>
                    <th className="py-3 px-4">Invoice #</th>
                    <th className="py-3 px-4">Vehicle & Chassis</th>
                    <th className="py-3 px-4 text-right">Final Price</th>
                    <th className="py-3 px-4 text-right">Collected</th>
                    <th className="py-3 px-4 text-right">Remaining Due</th>
                    <th className="py-3 px-4 text-center">Due Date</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-custom/50">
                  {isOutstandingLoading ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-text-secondary">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto text-rose-400 mb-2" />
                        Loading outstanding balances...
                      </td>
                    </tr>
                  ) : filteredOutstandingSales.length > 0 ? (
                    filteredOutstandingSales.map(sale => (
                      <tr key={sale.id} className="hover:bg-secondary-bg/70 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-bold text-text-primary">{sale.client_name}</p>
                          <p className="text-[10px] text-text-secondary">{sale.client_phone}</p>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-primary-accent">
                          {sale.invoice_number}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-text-primary">{sale.car_brand} {sale.car_model}</p>
                          <p className="text-[10px] font-mono text-text-secondary">{sale.chassis_number}</p>
                        </td>
                        <td className="py-3 px-4 text-right font-extrabold text-text-primary">
                          ₹{sale.final_amount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-400">
                          ₹{sale.total_paid.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-extrabold text-rose-400">
                          ₹{sale.remaining_balance.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {sale.due_date ? (
                            <div>
                              <p className="font-semibold text-text-primary">
                                {new Date(sale.due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                              </p>
                              {sale.days_overdue > 0 && (
                                <span className="text-[9px] font-extrabold text-rose-400 uppercase block">
                                  {sale.days_overdue} day(s) overdue
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-text-secondary">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {getStatusBadge(sale.status)}
                        </td>
                        <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => navigate(`/accounts/${sale.id}`)}
                            className="text-[10px] h-7 px-2 font-bold cursor-pointer"
                          >
                            View Sale
                          </Button>
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => handleOpenPaymentModal(sale)}
                            className="text-[10px] h-7 px-2.5 font-bold cursor-pointer"
                            leftIcon={<CreditCard className="h-3 w-3" />}
                          >
                            Record Payment
                          </Button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-text-secondary">
                        <CheckCircle2 className="h-8 w-8 mx-auto text-emerald-400 mb-2" />
                        No outstanding balances found matching your selected filters. All delivered vehicle sales are settled!
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: FINANCIAL REPORTS */}
      {activeTab === 'reporting' && (
        <div className="space-y-6">
          {/* Export Action Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card-bg border border-border-custom/80 p-4 rounded-xl">
            <div>
              <h2 className="text-sm font-bold text-text-primary flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-primary-accent" /> Dealership Financial Overview & Spreadsheets
              </h2>
              <p className="text-[11px] text-text-secondary">
                Period: <span className="font-bold text-text-primary">{periodFilter.toUpperCase()}</span> ({startDate || 'Beginning'} to {endDate || 'Today'})
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleExportPaymentsCSV}
                className="text-xs font-bold cursor-pointer border border-border-custom hover:bg-secondary-bg"
                leftIcon={<Download className="h-4 w-4 text-purple-400" />}
              >
                Export Payment Receipts CSV
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleExportReportCSV}
                className="text-xs font-bold cursor-pointer bg-primary-accent hover:bg-blue-600 text-white shadow-md shadow-blue-500/20"
                leftIcon={<Download className="h-4 w-4" />}
              >
                Export Financial Report CSV
              </Button>
            </div>
          </div>

          {/* Breakdown A: Sales Status Breakdown Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <Card className="bg-card-bg border border-emerald-500/30 p-3 text-center">
              <span className="text-[10px] font-extrabold uppercase text-emerald-400 tracking-wider block">Fully Paid Sales</span>
              <span className="text-2xl font-black text-emerald-400 mt-1 block">{summary?.paid_count || 0}</span>
              <span className="text-[10px] text-text-secondary font-semibold">100% Settled Invoices</span>
            </Card>
            <Card className="bg-card-bg border border-blue-500/30 p-3 text-center">
              <span className="text-[10px] font-extrabold uppercase text-blue-400 tracking-wider block">Partially Paid</span>
              <span className="text-2xl font-black text-blue-400 mt-1 block">{summary?.partial_count || 0}</span>
              <span className="text-[10px] text-text-secondary font-semibold">Active Installments</span>
            </Card>
            <Card className="bg-card-bg border border-amber-500/30 p-3 text-center">
              <span className="text-[10px] font-extrabold uppercase text-amber-400 tracking-wider block">Pending Payment</span>
              <span className="text-2xl font-black text-amber-400 mt-1 block">{summary?.pending_count || 0}</span>
              <span className="text-[10px] text-text-secondary font-semibold">Zero Payments Logged</span>
            </Card>
            <Card className="bg-card-bg border border-rose-500/30 p-3 text-center">
              <span className="text-[10px] font-extrabold uppercase text-rose-400 tracking-wider block">Overdue Sales</span>
              <span className="text-2xl font-black text-rose-400 mt-1 block">{summary?.overdue_count || 0}</span>
              <span className="text-[10px] text-text-secondary font-semibold">Past Due Date</span>
            </Card>
            <Card className="bg-card-bg border border-border-custom p-3 text-center">
              <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider block">Cancelled Sales</span>
              <span className="text-2xl font-black text-slate-400 mt-1 block">{summary?.cancelled_count || 0}</span>
              <span className="text-[10px] text-text-secondary font-semibold">Historical Audit Only</span>
            </Card>
          </div>

          {/* Breakdown B: Sales Performance by Vehicle Model Table */}
          <Card className="bg-card-bg border border-border-custom/80 overflow-hidden">
            <CardHeader className="p-4 border-b border-border-custom">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-primary flex items-center gap-2">
                <Car className="h-4 w-4 text-purple-400" /> Sales Performance by Vehicle Model
              </h3>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-secondary-bg/80 border-b border-border-custom text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                    <th className="py-3 px-4">Vehicle Model</th>
                    <th className="py-3 px-4 text-center">Units Sold</th>
                    <th className="py-3 px-4 text-right">Gross Sales Volume</th>
                    <th className="py-3 px-4 text-right">Revenue Collected</th>
                    <th className="py-3 px-4 text-right">Outstanding Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-custom/50">
                  {breakdowns?.modelBreakdown && breakdowns.modelBreakdown.length > 0 ? (
                    breakdowns.modelBreakdown.map(m => (
                      <tr key={m.model} className="hover:bg-secondary-bg/70 transition-colors">
                        <td className="py-3 px-4 font-bold text-text-primary">{m.model}</td>
                        <td className="py-3 px-4 text-center font-extrabold text-purple-400">{m.count}</td>
                        <td className="py-3 px-4 text-right font-extrabold text-text-primary">₹{m.totalSales.toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-400">₹{m.collected.toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4 text-right font-bold text-rose-400">₹{m.outstanding.toLocaleString('en-IN')}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-text-secondary">
                        No vehicle model sales recorded for this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Breakdown C: Payment Method Collection Table */}
          <Card className="bg-card-bg border border-border-custom/80 overflow-hidden">
            <CardHeader className="p-4 border-b border-border-custom">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-primary flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-emerald-400" /> Payment Method Collection Breakdown
              </h3>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-secondary-bg/80 border-b border-border-custom text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                    <th className="py-3 px-4">Payment Method</th>
                    <th className="py-3 px-4 text-center">Number of Receipts</th>
                    <th className="py-3 px-4 text-right">Total Amount Collected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-custom/50">
                  {breakdowns?.methodBreakdown && breakdowns.methodBreakdown.length > 0 ? (
                    breakdowns.methodBreakdown.map(pm => (
                      <tr key={pm.method} className="hover:bg-secondary-bg/70 transition-colors">
                        <td className="py-3 px-4 font-semibold text-text-primary">{pm.method}</td>
                        <td className="py-3 px-4 text-center font-bold text-primary-accent">{pm.count}</td>
                        <td className="py-3 px-4 text-right font-extrabold text-emerald-400">₹{pm.amount.toLocaleString('en-IN')}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-text-secondary">
                        No payment collection receipts logged.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Monthly Sales Breakdown */}
          <Card className="bg-card-bg border border-border-custom/80 overflow-hidden">
            <CardHeader className="p-4 border-b border-border-custom">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-primary flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary-accent" /> Monthly Sales Performance ({new Date().getFullYear()})
              </h3>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-secondary-bg/80 border-b border-border-custom text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                    <th className="py-3 px-4">Month</th>
                    <th className="py-3 px-4 text-center">Sales Count</th>
                    <th className="py-3 px-4 text-right">Gross Sales</th>
                    <th className="py-3 px-4 text-right">Amount Collected</th>
                    <th className="py-3 px-4 text-right">Outstanding Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-custom/50">
                  {monthlySummary && monthlySummary.map(m => (
                    <tr key={m.month_number} className="hover:bg-secondary-bg/70 transition-colors">
                      <td className="py-3 px-4 font-bold text-text-primary">{m.month}</td>
                      <td className="py-3 px-4 text-center font-extrabold text-primary-accent">{m.sales_count}</td>
                      <td className="py-3 px-4 text-right font-extrabold text-text-primary">
                        ₹{m.total_sales_amount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-400">
                        ₹{m.total_collected_amount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-rose-400">
                        ₹{m.total_outstanding_amount.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Yearly Performance */}
          <Card className="bg-card-bg border border-border-custom/80 overflow-hidden">
            <CardHeader className="p-4 border-b border-border-custom">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-primary flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-400" /> Historical Yearly Performance
              </h3>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-secondary-bg/80 border-b border-border-custom text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                    <th className="py-3 px-4">Year</th>
                    <th className="py-3 px-4 text-center">Total Sales Count</th>
                    <th className="py-3 px-4 text-right">Gross Sales Volume</th>
                    <th className="py-3 px-4 text-right">Total Revenue Collected</th>
                    <th className="py-3 px-4 text-right">Remaining Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-custom/50">
                  {yearlySummary && yearlySummary.map(y => (
                    <tr key={y.year} className="hover:bg-secondary-bg/70 transition-colors">
                      <td className="py-3 px-4 font-bold text-text-primary">{y.year}</td>
                      <td className="py-3 px-4 text-center font-extrabold text-purple-400">{y.sales_count}</td>
                      <td className="py-3 px-4 text-right font-extrabold text-text-primary">
                        ₹{y.total_sales_amount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-400">
                        ₹{y.total_collected_amount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-rose-400">
                        ₹{y.total_outstanding_amount.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* RECORD PAYMENT MODAL */}
      {paymentModalSale && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <Card className="w-full max-w-lg bg-card-bg border border-border-custom shadow-2xl overflow-hidden">
            <CardHeader className="p-4 border-b border-border-custom flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-emerald-400" /> Record Payment Installment
                </h3>
                <p className="text-[11px] text-text-secondary">
                  Invoice <span className="font-mono font-bold text-primary-accent">{paymentModalSale.invoice_number}</span> • {paymentModalSale.client_name}
                </p>
              </div>
              <button
                onClick={() => setPaymentModalSale(null)}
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
                    <span className="font-extrabold text-text-primary">₹{paymentModalSale.final_amount.toLocaleString('en-IN')}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-text-secondary block">Collected</span>
                    <span className="font-bold text-emerald-400">₹{paymentModalSale.total_paid.toLocaleString('en-IN')}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-text-secondary block">Remaining Due</span>
                    <span className="font-extrabold text-rose-400">₹{paymentModalSale.remaining_balance.toLocaleString('en-IN')}</span>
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
                    max={paymentModalSale.remaining_balance}
                    required
                    value={paymentAmount}
                    onChange={e => setPaymentAmount(e.target.value)}
                    placeholder="Enter amount paid..."
                    className="w-full h-11 bg-secondary-bg border border-border-custom focus:border-emerald-500 rounded-xl px-4 text-sm font-bold text-text-primary outline-none transition-all"
                  />
                  <p className="text-[10px] text-text-secondary">
                    Maximum allowed for full settlement: <span className="font-bold text-emerald-400">₹{paymentModalSale.remaining_balance.toLocaleString('en-IN')}</span>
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
                  onClick={() => setPaymentModalSale(null)}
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

      {/* INVOICE PDF PREVIEW / PRINT MODAL */}
      {pdfModalSale && (
        <InvoicePDFModal
          sale={pdfModalSale}
          businessSettings={businessSettings}
          onClose={() => setPdfModalSale(null)}
        />
      )}
    </div>
  );
};

export default Accounts;
