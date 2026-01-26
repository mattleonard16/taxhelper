"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface MerchantData {
  merchant: string;
  tax: string;
}

interface TopMerchantsProps {
  merchants: MerchantData[];
}

function LEDProgressBar({ percentage }: { percentage: number }) {
  const segments = 12;
  const activeSegments = Math.round((percentage / 100) * segments);

  return (
    <div className="flex h-2 gap-0.5">
      {Array.from({ length: segments }).map((_, i) => (
        <div
          key={i}
          className={cn(
            "flex-1 rounded-sm transition-all duration-200",
            i < activeSegments
              ? "bg-accent"
              : "bg-secondary"
          )}
        />
      ))}
    </div>
  );
}

export function TopMerchants({ merchants }: TopMerchantsProps) {
  const maxTax = merchants.length > 0 ? Math.max(...merchants.map((m) => parseFloat(m.tax))) : 0;

  return (
    <Card variant="retro" className="crt-screen">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle retro>TOP VENDORS</CardTitle>
        <Button variant="ghost" size="sm" asChild className="retro-button text-xs">
          <Link href="/transactions">
            VIEW ALL <ArrowRight className="ml-1 h-3 w-3" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {merchants.length === 0 ? (
          <div className="flex h-[200px] items-center justify-center font-mono text-sm text-muted-foreground">
            <span className="terminal-cursor">AWAITING DATA</span>
          </div>
        ) : (
          <div className="space-y-4">
            {merchants.map((merchant, index) => {
              const taxAmount = parseFloat(merchant.tax);
              const percentage = maxTax > 0 ? (taxAmount / maxTax) * 100 : 0;

              return (
                <Link
                  key={merchant.merchant}
                  href={`/transactions?search=${encodeURIComponent(merchant.merchant)}`}
                  className="group block space-y-2 rounded-lg p-3 -mx-3 transition-all hover:bg-primary/10"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Rank indicator */}
                      <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                        [{String(index + 1).padStart(2, "0")}]
                      </span>
                      {/* Merchant name - terminal style with dots */}
                      <span className="font-mono text-sm text-foreground truncate group-hover:text-primary">
                        {merchant.merchant.toUpperCase()}
                      </span>
                    </div>
                    {/* Amount */}
                    <span className="font-mono text-sm font-semibold text-accent shrink-0 ml-2">
                      {formatCurrency(taxAmount)}
                    </span>
                  </div>
                  {/* LED progress bar */}
                  <LEDProgressBar percentage={percentage} />
                </Link>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
