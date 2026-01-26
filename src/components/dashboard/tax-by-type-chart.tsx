"use client";

import Link from "next/link";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import { ArrowRight } from "lucide-react";

interface ByTypeData {
  SALES_TAX: string;
  INCOME_TAX: string;
  OTHER: string;
}

interface TaxByTypeChartProps {
  data: ByTypeData;
}

// Chart colors for light background
const COLORS = [
  "oklch(0.45 0.15 155)", // Teal - Sales Tax
  "oklch(0.55 0.16 75)",  // Amber - Income Tax
  "oklch(0.50 0.15 195)", // Cyan - Other
];

const LABELS: Record<string, string> = {
  SALES_TAX: "SALES",
  INCOME_TAX: "INCOME",
  OTHER: "OTHER",
};

export function TaxByTypeChart({ data }: TaxByTypeChartProps) {
  const chartData = Object.entries(data)
    .map(([name, value]) => ({
      name: LABELS[name] || name,
      value: parseFloat(value),
      key: name,
    }))
    .filter((d) => d.value > 0);

  const total = chartData.reduce((sum, d) => sum + d.value, 0);

  return (
    <Card variant="retro" className="crt-screen">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle retro>TAX ALLOCATION</CardTitle>
        <Button variant="ghost" size="sm" asChild className="retro-button text-xs">
          <Link href="/transactions">
            VIEW ALL <ArrowRight className="ml-1 h-3 w-3" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? (
          <div className="flex h-[300px] items-center justify-center font-mono text-sm text-muted-foreground">
            <span className="terminal-cursor">AWAITING DATA</span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-6 lg:flex-row lg:justify-between">
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <defs>
                  <filter id="pieGlow" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="3" result="coloredBlur" />
                    <feMerge>
                      <feMergeNode in="coloredBlur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={95}
                  paddingAngle={3}
                  dataKey="value"
                  strokeWidth={0}
                  filter="url(#pieGlow)"
                >
                  {chartData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-card border border-border rounded-lg px-3 py-2 shadow-lg">
                          <p className="font-display text-[10px] uppercase tracking-wider text-muted-foreground">
                            {data.name}
                          </p>
                          <p className="font-mono text-sm font-semibold text-accent">
                            {formatCurrency(data.value)}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {((data.value / total) * 100).toFixed(1)}%
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Legend */}
            <div className="flex flex-row gap-6 lg:flex-col lg:gap-3">
              {chartData.map((item, index) => (
                <Link
                  key={item.key}
                  href={`/transactions?type=${encodeURIComponent(item.key)}`}
                  className="group flex items-center gap-3 rounded-lg p-2 -m-2 transition-all hover:bg-secondary"
                >
                  {/* Color indicator */}
                  <div
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor: COLORS[index % COLORS.length],
                    }}
                  />
                  <div>
                    <p className="font-display text-xs uppercase tracking-wider text-foreground group-hover:text-primary">
                      {item.name}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {formatCurrency(item.value)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
