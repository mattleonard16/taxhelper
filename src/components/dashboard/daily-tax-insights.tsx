"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusLED } from "@/components/ui/status-led";
import { formatCurrency, formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

interface DailyTaxInsightsProps {
  timeseries: { date: string; tax: string }[];
  todayTax: string;
  avgDailyTax: string;
}

function LEDBarSegment({ active, color }: { active: boolean; color: string }) {
  return (
    <div
      className={cn(
        "flex-1 h-full min-w-[6px] rounded-sm transition-all duration-300",
        active ? "opacity-100" : "opacity-30"
      )}
      style={{
        background: active ? color : "oklch(0.90 0.01 85)",
      }}
    />
  );
}

export function DailyTaxInsights({
  timeseries,
  todayTax,
  avgDailyTax,
}: DailyTaxInsightsProps) {
  const today = new Date().toISOString().split("T")[0];
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = yesterdayDate.toISOString().split("T")[0];

  const yesterdayData = timeseries.find((d) => d.date === yesterday);

  const todayAmount = parseFloat(todayTax);
  const yesterdayAmount = yesterdayData ? parseFloat(yesterdayData.tax) : 0;
  const avgAmount = parseFloat(avgDailyTax);

  const changeFromYesterday =
    yesterdayAmount > 0
      ? ((todayAmount - yesterdayAmount) / yesterdayAmount) * 100
      : todayAmount > 0
        ? 100
        : 0;

  const vsAverage =
    avgAmount > 0 ? ((todayAmount - avgAmount) / avgAmount) * 100 : 0;

  const last7Days = timeseries.slice(-7);
  const maxTax = Math.max(...last7Days.map((d) => parseFloat(d.tax)), 1);

  return (
    <Card variant="retro" className="crt-screen">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle retro>DAILY STATUS</CardTitle>
          <div className="flex items-center gap-2">
            <StatusLED
              status={todayAmount > avgAmount ? "warning" : "ok"}
              size="sm"
            />
            <span className="font-mono text-[10px] text-muted-foreground">
              {new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase()}
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Today vs Yesterday */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1 rounded-lg bg-secondary/50 p-3">
            <p className="font-display text-[10px] uppercase tracking-wider text-muted-foreground">
              CURRENT SESSION
            </p>
            <p className="font-mono text-2xl font-bold text-accent">
              {formatCurrency(todayAmount)}
            </p>
            {yesterdayAmount > 0 && (
              <p
                className={cn(
                  "font-mono text-xs font-medium",
                  changeFromYesterday >= 0 ? "text-destructive" : "text-accent"
                )}
              >
                {changeFromYesterday >= 0 ? "+" : ""}{changeFromYesterday.toFixed(1)}% VS PREV
              </p>
            )}
          </div>
          <div className="space-y-1 rounded-lg bg-secondary/50 p-3">
            <p className="font-display text-[10px] uppercase tracking-wider text-muted-foreground">
              PREVIOUS SESSION
            </p>
            <p className="font-mono text-2xl font-bold text-foreground">
              {formatCurrency(yesterdayAmount)}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              {yesterdayData ? formatShortDate(yesterday).toUpperCase() : "NO DATA"}
            </p>
          </div>
        </div>

        {/* Comparison to Average */}
        <div className="rounded-lg bg-secondary/50 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-display text-xs uppercase tracking-wider text-foreground">
                VS DAILY AVERAGE
              </p>
              <p className="font-mono text-xs text-muted-foreground">
                AVG: {formatCurrency(avgAmount)}/DAY
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusLED
                status={
                  vsAverage > 10
                    ? "error"
                    : vsAverage < -10
                      ? "ok"
                      : "warning"
                }
                size="sm"
              />
              <span
                className={cn(
                  "font-mono text-lg font-bold",
                  vsAverage > 10
                    ? "text-destructive"
                    : vsAverage < -10
                      ? "text-accent"
                      : "text-primary"
                )}
              >
                {vsAverage >= 0 ? "+" : ""}
                {vsAverage.toFixed(0)}%
              </span>
            </div>
          </div>
        </div>

        {/* Mini 7-day LED bar chart */}
        <div className="space-y-3">
          <p className="font-display text-[10px] uppercase tracking-wider text-muted-foreground">
            7-DAY HISTORY
          </p>
          <div className="flex h-16 items-end gap-1.5">
            {last7Days.length === 0 ? (
              <p className="font-mono text-xs text-muted-foreground terminal-cursor">
                AWAITING DATA
              </p>
            ) : (
              last7Days.map((day) => {
                const taxValue = parseFloat(day.tax);
                const height = (taxValue / maxTax) * 100;
                const isToday = day.date === today;
                const segments = 8;
                const activeSegments = Math.round((height / 100) * segments);

                return (
                  <div key={day.date} className="flex flex-1 flex-col items-center gap-1.5">
                    {/* LED bar stack */}
                    <div className="flex w-full flex-col-reverse gap-0.5 h-12">
                      {Array.from({ length: segments }).map((_, i) => (
                        <LEDBarSegment
                          key={i}
                          active={i < activeSegments}
                          color={isToday ? "oklch(0.60 0.18 75)" : "oklch(0.45 0.15 155)"}
                        />
                      ))}
                    </div>
                    <span className="font-mono text-[9px] text-muted-foreground">
                      {new Date(day.date).toLocaleDateString("en-US", { weekday: "narrow" })}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
