"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusLED } from "@/components/ui/status-led";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Summary } from "@/types";

type BalanceTotals = Summary["byTypeTotals"];

function parseAmount(value: string | undefined): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

export function calculateBalanceTotals(totals?: BalanceTotals) {
  if (!totals) {
    return { income: 0, expenses: 0, balance: 0 };
  }
  const income = parseAmount(totals.INCOME_TAX);
  const sales = parseAmount(totals.SALES_TAX);
  const other = parseAmount(totals.OTHER);
  const expenses = sales + other;
  const balance = income - expenses;

  return { income, expenses, balance };
}

function HorizontalGauge({
  value,
  max,
  color,
  direction,
}: {
  value: number;
  max: number;
  color: string;
  direction: "left" | "right";
}) {
  const percentage = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  const segments = 10;
  const activeSegments = Math.round((percentage / 100) * segments);

  return (
    <div className={cn("flex h-3 gap-0.5", direction === "left" && "flex-row-reverse")}>
      {Array.from({ length: segments }).map((_, i) => (
        <div
          key={i}
          className="flex-1 rounded-sm transition-all duration-300"
          style={{
            background: i < activeSegments ? color : "oklch(0.90 0.01 85)",
          }}
        />
      ))}
    </div>
  );
}

export function BalanceCard({ totals }: { totals: BalanceTotals }) {
  const { income, expenses, balance } = calculateBalanceTotals(totals);
  const maxValue = Math.max(income, expenses, 1);
  const balanceStatus = balance >= 0 ? "ok" : "error";

  return (
    <Card variant="retro" className="crt-screen" data-testid="balance-card">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle retro>BALANCE STATUS</CardTitle>
          <StatusLED status={balanceStatus} size="sm" />
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Main balance display */}
        <div className="text-center">
          <p
            className={cn(
              "font-mono text-4xl font-bold tracking-tight",
              balance >= 0
                ? "text-accent"
                : "text-destructive"
            )}
          >
            {formatCurrency(balance)}
          </p>
          <p className="font-display text-[10px] uppercase tracking-widest text-muted-foreground mt-1">
            NET POSITION
          </p>
        </div>

        {/* Income/Expense gauges */}
        <div className="space-y-4">
          {/* Income gauge */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-display text-[10px] uppercase tracking-wider text-muted-foreground">
                INCOME
              </span>
              <span className="font-mono text-sm text-accent font-semibold">
                {formatCurrency(income)}
              </span>
            </div>
            <HorizontalGauge
              value={income}
              max={maxValue}
              color="oklch(0.45 0.15 155)"
              direction="right"
            />
          </div>

          {/* Expense gauge */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-display text-[10px] uppercase tracking-wider text-muted-foreground">
                EXPENSES
              </span>
              <span className="font-mono text-sm text-primary font-semibold">
                {formatCurrency(expenses)}
              </span>
            </div>
            <HorizontalGauge
              value={expenses}
              max={maxValue}
              color="oklch(0.60 0.18 75)"
              direction="right"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
