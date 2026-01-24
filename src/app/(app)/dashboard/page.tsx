"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { TopMerchants } from "@/components/dashboard/top-merchants";
import { DailyTaxInsights } from "@/components/dashboard/daily-tax-insights";
import { OnboardingChecklist } from "@/components/dashboard/onboarding-checklist";
import { ReceiptOrchestrationStats } from "@/components/dashboard/receipt-orchestration-stats";
import { DeductibleSummary } from "@/components/dashboard/deductible-summary";
import { BalanceCard } from "@/components/dashboard/balance-card";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { TransactionList } from "@/components/transactions/transaction-list";
import { toast } from "sonner";
import { Transaction } from "@/types";
import { DashboardSkeleton, ChartSkeleton } from "@/components/ui/skeleton";
import { DeleteConfirmDialog } from "@/components/ui/delete-confirm-dialog";
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts";
import { useDashboardData } from "@/hooks/use-dashboard-data";

// Dynamic imports for chart components to reduce initial bundle size
// Charts use recharts (~250KB) which is heavy - load only when needed
const TaxTimeseriesChart = dynamic(
  () => import("@/components/dashboard/tax-timeseries-chart").then(mod => ({ default: mod.TaxTimeseriesChart })),
  { loading: () => <ChartSkeleton />, ssr: false }
);

const TaxByTypeChart = dynamic(
  () => import("@/components/dashboard/tax-by-type-chart").then(mod => ({ default: mod.TaxByTypeChart })),
  { loading: () => <ChartSkeleton />, ssr: false }
);

const CategoryBreakdownChart = dynamic(
  () => import("@/components/dashboard/category-breakdown-chart").then(mod => ({ default: mod.CategoryBreakdownChart })),
  { loading: () => <ChartSkeleton />, ssr: false }
);

export default function DashboardPage() {
  const { data, loading, refresh } = useDashboardData();
  const [formOpen, setFormOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { summary, transactions, receiptStats } = data;

  // Keyboard shortcuts
  useKeyboardShortcuts({
    n: () => {
      if (!formOpen) {
        setEditingTransaction(null);
        setFormOpen(true);
      }
    },
    Escape: () => {
      if (deleteDialogOpen) {
        setDeleteDialogOpen(false);
      } else if (formOpen) {
        setFormOpen(false);
        setEditingTransaction(null);
      }
    },
  });

  const handleEdit = (transaction: Transaction) => {
    setEditingTransaction(transaction);
    setFormOpen(true);
  };

  const handleDeleteClick = (id: string) => {
    setDeletingId(id);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingId) return;

    try {
      const response = await fetch(`/api/transactions/${deletingId}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("Transaction deleted");
        refresh();
      } else {
        toast.error("Failed to delete transaction");
      }
    } catch {
      toast.error("Something went wrong");
    } finally {
      setDeleteDialogOpen(false);
      setDeletingId(null);
    }
  };

  const handleFormClose = (open: boolean) => {
    setFormOpen(open);
    if (!open) {
      setEditingTransaction(null);
    }
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="section-gap">
      <PageHeader
        title="Dashboard"
        subtitle="Track your tax awareness across all transactions"
      >
        <Button
          className="hidden sm:flex"
          onClick={() => setFormOpen(true)}
        >
          <Plus className="mr-2 h-4 w-4" />
          Add Transaction
        </Button>
      </PageHeader>

      {/* Mobile FAB */}
      <Button
        size="icon"
        className="fixed bottom-24 right-4 z-50 h-14 w-14 rounded-full bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/40 transition-all hover:scale-105 active:scale-95 sm:hidden"
        onClick={() => setFormOpen(true)}
      >
        <Plus className="h-6 w-6" />
        <span className="sr-only">Add Transaction</span>
      </Button>

      {/* Onboarding Checklist */}
        <OnboardingChecklist
          onAddTransaction={() => {
            setEditingTransaction(null);
            setFormOpen(true);
          }}
        onRefreshData={refresh}
        />

      {summary && (
        <>
          <SummaryCards
            totalTax={summary.totalTax}
            totalSpent={summary.totalSpent}
            taxShare={summary.taxShare}
            transactionCount={summary.transactionCount}
            todayTax={summary.todayTax}
            avgDailyTax={summary.avgDailyTax}
          />

          <div className="grid gap-6 md:grid-cols-2">
            <TaxTimeseriesChart data={summary.timeseries} />
            <TaxByTypeChart data={summary.byType} />
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <DailyTaxInsights
              timeseries={summary.timeseries}
              todayTax={summary.todayTax}
              avgDailyTax={summary.avgDailyTax}
            />
            <TopMerchants merchants={summary.topMerchants} />
          </div>

          {receiptStats && (
            <>
              <ReceiptOrchestrationStats
                receipts={receiptStats.receipts}
                tax={receiptStats.tax}
              />
              
              <DeductibleSummary
                total={receiptStats.deductions.total}
                count={receiptStats.deductions.count}
                totalSpent={receiptStats.tax.totalSpent}
                avgConfidence={receiptStats.avgConfidence}
              />

              <div className="grid gap-6 md:grid-cols-2">
                <CategoryBreakdownChart categories={receiptStats.categories} />
                <BalanceCard totals={summary.byTypeTotals} />
              </div>
            </>
          )}
        </>
      )}

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Recent Transactions</h2>
          <Button variant="ghost" asChild>
            <Link href="/transactions">View all →</Link>
          </Button>
        </div>
        <TransactionList
          transactions={transactions}
          onEdit={handleEdit}
          onDelete={handleDeleteClick}
        />
      </div>

      <TransactionForm
        open={formOpen}
        onOpenChange={handleFormClose}
        onSuccess={refresh}
        transaction={editingTransaction}
      />

      <DeleteConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={handleDeleteConfirm}
        title="Delete transaction?"
        description="This action cannot be undone. This will permanently delete the transaction."
      />
    </div>
  );
}
