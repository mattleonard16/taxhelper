"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusLED } from "@/components/ui/status-led";
import { formatCurrency } from "@/lib/format";
import { useCurrency } from "@/hooks/use-user-settings";
import { ArrowRight } from "lucide-react";

interface DeductibleSummaryProps {
  total: string;
  count: number;
  totalSpent: string;
  avgConfidence: number | null;
}

function CircularGauge({
  percentage,
  color,
  size = 70,
}: {
  percentage: number;
  color: string;
  size?: number;
}) {
  const strokeWidth = 5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <div className="relative" style={{ width: size, height: size }}>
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
      <div className="absolute inset-0 flex items-center justify-center">
        <span
          className="font-mono text-sm font-bold"
          style={{ color }}
        >
          {percentage.toFixed(0)}%
        </span>
      </div>
    </div>
  );
}

export function DeductibleSummary({
  total,
  count,
  totalSpent,
  avgConfidence,
}: DeductibleSummaryProps) {
  const userCurrency = useCurrency();
  const deductibleAmount = parseFloat(total);
  const spentAmount = parseFloat(totalSpent);
  const percentage = spentAmount > 0 ? (deductibleAmount / spentAmount) * 100 : 0;
  const confidencePercent = avgConfidence !== null ? Math.round(avgConfidence * 100) : null;

  return (
    <Card variant="retro" className="crt-screen">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle retro>DEDUCTION ANALYSIS</CardTitle>
        <Button variant="ghost" size="sm" asChild className="retro-button text-xs">
          <Link href="/deductions">
            DETAILS <ArrowRight className="ml-1 h-3 w-3" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {/* Deductible amount */}
          <div className="flex items-center gap-4 rounded-lg bg-secondary/50 p-4">
            <CircularGauge
              percentage={Math.min(percentage, 100)}
              color="oklch(0.45 0.15 155)"
            />
            <div className="space-y-1">
              <p className="font-display text-[10px] uppercase tracking-wider text-muted-foreground">
                DEDUCTIBLE
              </p>
              <p className="font-mono text-xl font-bold text-accent">
                {formatCurrency(deductibleAmount, userCurrency)}
              </p>
              <p className="font-mono text-[10px] text-muted-foreground">
                {count} ITEM{count !== 1 ? "S" : ""} FLAGGED
              </p>
            </div>
          </div>

          {/* Deductible rate */}
          <div className="flex items-center gap-4 rounded-lg bg-secondary/50 p-4">
            <CircularGauge
              percentage={Math.min(percentage, 100)}
              color="oklch(0.50 0.15 195)"
            />
            <div className="space-y-1">
              <p className="font-display text-[10px] uppercase tracking-wider text-muted-foreground">
                DEDUCTION RATE
              </p>
              <p className="font-mono text-xl font-bold"
                style={{
                  color: "oklch(0.50 0.15 195)",
                }}
              >
                {percentage.toFixed(1)}%
              </p>
              <p className="font-mono text-[10px] text-muted-foreground">
                OF TOTAL SPEND
              </p>
            </div>
          </div>

          {/* Extraction accuracy */}
          {confidencePercent !== null && (
            <div className="flex items-center gap-4 rounded-lg bg-secondary/50 p-4">
              <div className="relative">
                <CircularGauge
                  percentage={confidencePercent}
                  color="oklch(0.60 0.18 75)"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <p className="font-display text-[10px] uppercase tracking-wider text-muted-foreground">
                    ACCURACY
                  </p>
                  <StatusLED
                    status={confidencePercent >= 80 ? "ok" : confidencePercent >= 60 ? "warning" : "error"}
                    size="sm"
                  />
                </div>
                <p className="font-mono text-xl font-bold text-primary">
                  {confidencePercent}%
                </p>
                <p className="font-mono text-[10px] text-muted-foreground">
                  EXTRACTION CONF
                </p>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
