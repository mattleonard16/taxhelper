"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatShortDate } from "@/lib/format";

interface TimeseriesData {
  date: string;
  tax: string;
}

interface TaxTimeseriesChartProps {
  data: TimeseriesData[];
}

export function TaxTimeseriesChart({ data }: TaxTimeseriesChartProps) {
  const chartData = data.map((d) => ({
    date: d.date,
    tax: parseFloat(d.tax),
    formattedDate: formatShortDate(d.date),
  }));

  return (
    <Card variant="retro" className="crt-screen">
      <CardHeader>
        <CardTitle retro>TEMPORAL ANALYSIS</CardTitle>
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? (
          <div className="flex h-[300px] items-center justify-center font-mono text-sm text-muted-foreground">
            <span className="terminal-cursor">NO DATA AVAILABLE</span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                {/* Teal gradient for light background */}
                <linearGradient id="taxGradientRetro" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="oklch(0.45 0.15 155)" stopOpacity={0.3} />
                  <stop offset="50%" stopColor="oklch(0.45 0.15 155)" stopOpacity={0.1} />
                  <stop offset="100%" stopColor="oklch(0.45 0.15 155)" stopOpacity={0} />
                </linearGradient>
              </defs>

              {/* Subtle grid */}
              <CartesianGrid
                stroke="oklch(0.50 0.015 85 / 0.3)"
                strokeDasharray="2 4"
                vertical={false}
              />

              <XAxis
                dataKey="formattedDate"
                axisLine={false}
                tickLine={false}
                tick={{
                  fill: "oklch(0.50 0.015 85)",
                  fontSize: 10,
                  fontFamily: "var(--font-jetbrains-mono)",
                }}
                dy={10}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{
                  fill: "oklch(0.50 0.015 85)",
                  fontSize: 10,
                  fontFamily: "var(--font-jetbrains-mono)",
                }}
                tickFormatter={(value) => `$${value}`}
                dx={-10}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-card border border-border rounded-lg px-3 py-2 shadow-lg">
                        <p className="font-display text-[10px] uppercase tracking-wider text-muted-foreground">
                          {payload[0].payload.formattedDate}
                        </p>
                        <p className="font-mono text-sm font-semibold text-accent">
                          {formatCurrency(payload[0].value as number)}
                        </p>
                      </div>
                    );
                  }
                  return null;
                }}
              />

              {/* Step chart */}
              <Area
                type="step"
                dataKey="tax"
                stroke="oklch(0.45 0.15 155)"
                strokeWidth={2}
                fill="url(#taxGradientRetro)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
