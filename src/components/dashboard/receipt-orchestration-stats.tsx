"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusLED } from "@/components/ui/status-led";
import { formatCurrency } from "@/lib/format";
import { useCurrency } from "@/hooks/use-user-settings";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface ReceiptStatsProps {
  receipts: {
    total: number;
    processed: number;
    pending: number;
    failed: number;
  };
  tax: {
    totalPaid: string;
    totalSpent: string;
    transactionCount: number;
  };
}

function CircularGauge({
  value,
  max,
  color,
  size = 80,
}: {
  value: number;
  max: number;
  color: string;
  size?: number;
}) {
  const percentage = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <svg width={size} height={size} className="transform -rotate-90">
      {/* Background circle */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="oklch(0.90 0.01 85)"
        strokeWidth={strokeWidth}
      />
      {/* Progress arc */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        style={{
          transition: "stroke-dashoffset 0.5s ease-out",
        }}
      />
    </svg>
  );
}

export function ReceiptOrchestrationStats({
  receipts,
  tax,
}: ReceiptStatsProps) {
  const userCurrency = useCurrency();
  const processedPercentage = receipts.total > 0
    ? Math.round((receipts.processed / receipts.total) * 100)
    : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm uppercase tracking-wider text-primary">
          RECEIPT INTELLIGENCE
        </h2>
        <Button variant="ghost" size="sm" asChild className="retro-button text-xs">
          <Link href="/receipts">
            INBOX <ArrowRight className="ml-1 h-3 w-3" />
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
        {/* Processed receipts - circular gauge */}
        <Card variant="retro" className="relative overflow-hidden">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle retro className="text-xs">PROCESSED</CardTitle>
              <StatusLED
                status={receipts.pending > 0 ? "warning" : "ok"}
                size="sm"
              />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="relative">
                <CircularGauge
                  value={receipts.processed}
                  max={receipts.total || 1}
                  color="oklch(0.45 0.15 155)"
                />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="font-mono text-lg font-bold text-accent">
                    {processedPercentage}%
                  </span>
                </div>
              </div>
              <div className="space-y-1">
                <p className="font-mono text-2xl font-bold text-foreground">
                  {receipts.processed}
                </p>
                <p className="font-display text-[9px] uppercase tracking-wider text-muted-foreground">
                  {receipts.pending > 0 && (
                    <span className="text-primary">
                      {receipts.pending} PENDING
                      <span className="terminal-cursor" />
                    </span>
                  )}
                  {receipts.pending === 0 && "ALL COMPLETE"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Total tax paid */}
        <Card variant="retro" className="relative overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle retro className="text-xs">TAX COLLECTED</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <p className="font-mono text-2xl font-bold text-accent">
                {formatCurrency(parseFloat(tax.totalPaid), userCurrency)}
              </p>
              <p className="font-display text-[9px] uppercase tracking-wider text-muted-foreground">
                FROM {tax.transactionCount} RECORDS
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Failed receipts - only show if failures exist */}
        {receipts.failed > 0 && (
          <Card variant="retro" className="relative overflow-hidden">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle retro className="text-xs">ATTENTION REQUIRED</CardTitle>
                <StatusLED status="error" size="sm" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <p className="font-mono text-2xl font-bold text-destructive">
                  {receipts.failed}
                </p>
                <p className="font-display text-[9px] uppercase tracking-wider text-muted-foreground">
                  PROCESSING ERRORS
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
