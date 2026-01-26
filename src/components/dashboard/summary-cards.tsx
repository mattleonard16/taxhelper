"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusLED } from "@/components/ui/status-led";
import { formatCurrency, formatPercent } from "@/lib/format";
import { useCurrency } from "@/hooks/use-user-settings";
import { cn } from "@/lib/utils";
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
} from "motion/react";
import { cardBootVariants, staggerContainerVariants } from "@/lib/retro-animations";

interface SummaryCardsProps {
  totalTax: string;
  totalSpent: string;
  taxShare: number;
  transactionCount: number;
  todayTax: string;
  avgDailyTax: string;
}

function AnimatedValue({
  value,
  format,
  durationMs = 800,
}: {
  value: number;
  format: (value: number) => string;
  durationMs?: number;
}) {
  const reducedMotion = useReducedMotion();
  const initialValue = reducedMotion ? value : 0;
  const motionValue = useMotionValue(initialValue);
  const [display, setDisplay] = useState(() => format(initialValue));

  useMotionValueEvent(motionValue, "change", (latest) => {
    setDisplay(format(latest));
  });

  useEffect(() => {
    if (reducedMotion) {
      motionValue.set(value);
      return;
    }

    const controls = animate(motionValue, value, {
      duration: durationMs / 1000,
      ease: "easeOut",
    });

    return () => controls.stop();
  }, [durationMs, format, motionValue, reducedMotion, value]);

  return <span>{display}</span>;
}

function getStatusFromValue(value: number, type: string): "ok" | "warning" | "error" {
  if (type === "tax" || type === "taxToday") {
    // Higher tax = more warning
    if (value > 100) return "error";
    if (value > 50) return "warning";
    return "ok";
  }
  if (type === "taxRate") {
    if (value > 0.15) return "error";
    if (value > 0.08) return "warning";
    return "ok";
  }
  // Default: everything ok
  return "ok";
}

export const SummaryCards = React.memo(function SummaryCards({
  totalTax,
  totalSpent,
  taxShare,
  transactionCount,
  todayTax,
  avgDailyTax,
}: SummaryCardsProps) {
  const reducedMotion = useReducedMotion();
  const userCurrency = useCurrency();

  const cards = useMemo(() => {
    const currency = (v: number) => formatCurrency(v, userCurrency);
    const integer = (v: number) => Math.round(v).toString();

    return [
      {
        title: "TAX TODAY",
        value: parseFloat(todayTax) || 0,
        format: currency,
        subtitle: "CURRENT SESSION",
        statusType: "taxToday",
      },
      {
        title: "DAILY AVG",
        value: parseFloat(avgDailyTax) || 0,
        format: currency,
        subtitle: "PER DAY TRACKED",
        statusType: "tax",
      },
      {
        title: "TOTAL TAX",
        value: parseFloat(totalTax) || 0,
        format: currency,
        subtitle: "THIS CYCLE",
        statusType: "tax",
      },
      {
        title: "EXPENDITURE",
        value: parseFloat(totalSpent) || 0,
        format: currency,
        subtitle: "TRACKED AMOUNT",
        statusType: "spending",
      },
      {
        title: "TAX RATIO",
        value: taxShare || 0,
        format: formatPercent,
        subtitle: "OF TOTAL SPEND",
        statusType: "taxRate",
      },
      {
        title: "TRANSACTIONS",
        value: transactionCount,
        format: integer,
        subtitle: "RECORDS LOGGED",
        statusType: "count",
      },
    ];
  }, [avgDailyTax, taxShare, todayTax, totalSpent, totalTax, transactionCount, userCurrency]);

  return (
    <motion.div
      className="grid gap-4 sm:grid-cols-2 md:grid-cols-3"
      variants={staggerContainerVariants}
      initial={reducedMotion ? "visible" : "hidden"}
      animate="visible"
    >
      {cards.map((card, i) => (
        <motion.div
          key={card.title}
          variants={cardBootVariants}
          custom={i}
          whileHover={
            reducedMotion
              ? undefined
              : {
                  y: -4,
                  boxShadow: "0 8px 24px -8px oklch(0 0 0 / 0.12)",
                }
          }
          transition={{ duration: 0.2 }}
        >
          <Card variant="retro" className="relative overflow-hidden">
            {/* Status LED */}
            <div className="absolute right-4 top-4">
              <StatusLED
                status={getStatusFromValue(card.value, card.statusType)}
                size="sm"
              />
            </div>

            <CardHeader className="pb-2">
              <CardTitle retro className="text-xs">
                {card.title}
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-1">
              {/* Large accent number */}
              <div className="font-mono text-3xl font-bold tracking-tight text-accent">
                <AnimatedValue value={card.value} format={card.format} />
              </div>

              {/* Subtitle */}
              <p className="font-display text-[10px] uppercase tracking-widest text-muted-foreground">
                {card.subtitle}
              </p>
            </CardContent>

            {/* Bottom accent line */}
            <div className="absolute bottom-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
          </Card>
        </motion.div>
      ))}
    </motion.div>
  );
});
