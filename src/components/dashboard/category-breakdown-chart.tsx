"use client";

import Link from "next/link";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import { useCurrency } from "@/hooks/use-user-settings";
import { ArrowRight } from "lucide-react";

export interface CategoryData {
  category: string;
  categoryCode: string;
  amount: number;
  count: number;
}

interface CategoryBreakdownChartProps {
  categories: CategoryData[];
}

// Category color palette for light background
const RETRO_COLORS = [
  "oklch(0.45 0.15 155)", // Teal
  "oklch(0.55 0.16 75)",  // Amber
  "oklch(0.50 0.15 195)", // Cyan
  "oklch(0.40 0.12 155)", // Darker teal
  "oklch(0.50 0.12 75)",  // Darker amber
  "oklch(0.45 0.12 195)", // Darker cyan
];

function getRetroCategoryColor(index: number): string {
  return RETRO_COLORS[index % RETRO_COLORS.length];
}

export function formatCategoryPercent(value: number, total: number): string {
  if (!Number.isFinite(total) || total <= 0) {
    return "0.0%";
  }
  const percent = (value / total) * 100;
  if (!Number.isFinite(percent)) {
    return "0.0%";
  }
  return `${percent.toFixed(1)}%`;
}

export function CategoryBreakdownChart({ categories }: CategoryBreakdownChartProps) {
  const userCurrency = useCurrency();

  const chartData = categories.map((cat, index) => ({
    name: cat.category,
    value: cat.amount,
    code: cat.categoryCode,
    count: cat.count,
    color: getRetroCategoryColor(index),
  }));

  const total = chartData.reduce((sum, d) => sum + d.value, 0);

  return (
    <Card variant="retro" className="crt-screen">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle retro>EXPENSE CATEGORIES</CardTitle>
        <Button variant="ghost" size="sm" asChild className="retro-button text-xs">
          <Link href="/transactions">
            VIEW ALL <ArrowRight className="ml-1 h-3 w-3" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? (
          <div className="flex h-[300px] items-center justify-center font-mono text-sm text-muted-foreground">
            <span className="terminal-cursor">NO CATEGORIZED DATA</span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-6 lg:flex-row lg:justify-between">
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <defs>
                  <filter id="categoryGlow" x="-50%" y="-50%" width="200%" height="200%">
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
                  filter="url(#categoryGlow)"
                >
                  {chartData.map((item) => (
                    <Cell key={`cell-${item.code}`} fill={item.color} />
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
                            {formatCurrency(data.value, userCurrency)}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {data.count} ITEM{data.count !== 1 ? "S" : ""} ({formatCategoryPercent(data.value, total)})
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Ranked legend */}
            <div className="flex flex-wrap gap-4 lg:flex-col lg:gap-2">
              {chartData.slice(0, 6).map((item, index) => (
                <Link
                  key={item.code}
                  href={`/transactions?category=${encodeURIComponent(item.code)}`}
                  className="group flex items-center gap-3 rounded-lg p-2 -m-2 transition-all hover:bg-secondary"
                >
                  {/* Rank number */}
                  <span className="font-mono text-[10px] text-muted-foreground">
                    [{String(index + 1).padStart(2, "0")}]
                  </span>
                  {/* Color indicator */}
                  <div
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor: item.color,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-xs uppercase tracking-wider text-foreground group-hover:text-primary truncate">
                      {item.name}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {formatCurrency(item.value, userCurrency)}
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
