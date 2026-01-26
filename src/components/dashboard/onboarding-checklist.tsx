"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusLED } from "@/components/ui/status-led";
import { cn } from "@/lib/utils";
import {
  Plus,
  Receipt,
  Settings,
  Lightbulb,
  X,
  Loader2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { OnboardingStatus } from "@/app/api/onboarding/route";

interface ChecklistItem {
  id: string;
  label: string;
  description: string;
  href: string;
  icon: React.ElementType;
  completed: boolean;
}

interface OnboardingChecklistProps {
  onAddTransaction: () => void;
  onRefreshData: () => void;
}

function BootProgressBar({ progress }: { progress: number }) {
  const segments = 20;
  const activeSegments = Math.round((progress / 100) * segments);

  return (
    <div className="flex h-3 gap-0.5">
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

export function OnboardingChecklist({
  onAddTransaction,
  onRefreshData,
}: OnboardingChecklistProps) {
  const [status, setStatus] = useState<OnboardingStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingSampleData, setLoadingSampleData] = useState(false);
  const [clearingSampleData, setClearingSampleData] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/onboarding");
      if (response.ok) {
        const data = await response.json();
        setStatus(data);
      }
    } catch (error) {
      console.error("Error fetching onboarding status:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const isDismissed = window.localStorage?.getItem?.("onboarding-dismissed") === "true";
      setDismissed(Boolean(isDismissed));
    } catch {
      setDismissed(false);
    }
  }, []);

  const handleDismiss = () => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage?.setItem?.("onboarding-dismissed", "true");
      setDismissed(true);
    } catch {
      setDismissed(true);
    }
  };

  const handleLoadSampleData = async () => {
    setLoadingSampleData(true);
    try {
      const response = await fetch("/api/sample-data", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Failed to load sample data");
      }

      const data = await response.json();

      if (data.alreadyExisted) {
        toast.info("Sample data was already loaded");
      } else {
        toast.success(`Loaded ${data.created} sample transactions`);
      }

      await fetchStatus();
      onRefreshData();
    } catch (error) {
      console.error("Error loading sample data:", error);
      toast.error("Failed to load sample data");
    } finally {
      setLoadingSampleData(false);
    }
  };

  const handleClearSampleData = async () => {
    setClearingSampleData(true);
    try {
      const response = await fetch("/api/sample-data", {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to clear sample data");
      }

      const data = await response.json();
      toast.success(data.message);

      await fetchStatus();
      onRefreshData();
    } catch (error) {
      console.error("Error clearing sample data:", error);
      toast.error("Failed to clear sample data");
    } finally {
      setClearingSampleData(false);
    }
  };

  if (loading) {
    return null;
  }

  if (dismissed || status?.allComplete) {
    return null;
  }

  const checklistItems: ChecklistItem[] = [
    {
      id: "transaction",
      label: "ADD TRANSACTION",
      description: "Initialize spending tracker",
      href: "#",
      icon: Plus,
      completed: status?.hasTransaction ?? false,
    },
    {
      id: "receipt",
      label: "SCAN RECEIPT",
      description: "Upload for OCR processing",
      href: "/transactions",
      icon: Receipt,
      completed: status?.hasReceipt ?? false,
    },
    {
      id: "taxrate",
      label: "SET TAX RATE",
      description: "Configure default parameters",
      href: "/settings",
      icon: Settings,
      completed: status?.hasTaxRate ?? false,
    },
    {
      id: "insight",
      label: "VIEW INSIGHT",
      description: "Access pattern analysis",
      href: "/insights",
      icon: Lightbulb,
      completed: status?.hasInsight ?? false,
    },
  ];

  const completedCount = checklistItems.filter((item) => item.completed).length;
  const progress = (completedCount / checklistItems.length) * 100;

  return (
    <Card variant="retro" className="relative overflow-hidden crt-screen">
      {/* Dismiss button */}
      <button
        onClick={handleDismiss}
        className="absolute right-3 top-3 z-20 rounded-full p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        aria-label="Dismiss onboarding"
      >
        <X className="h-4 w-4" />
      </button>

      <CardHeader className="pb-3">
        <div className="flex items-center gap-3">
          <StatusLED status={progress === 100 ? "ok" : "warning"} size="md" />
          <CardTitle retro>SYSTEM INITIALIZATION</CardTitle>
        </div>
        <p className="font-mono text-xs text-muted-foreground mt-1">
          COMPLETE SEQUENCE TO UNLOCK ALL FEATURES
        </p>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Boot progress bar */}
        <div className="space-y-2">
          <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
            <span>BOOT SEQUENCE</span>
            <span>{completedCount}/{checklistItems.length} MODULES LOADED</span>
          </div>
          <BootProgressBar progress={progress} />
        </div>

        {/* Checklist items - terminal style */}
        <ul className="space-y-2">
          {checklistItems.map((item, index) => {
            const Icon = item.icon;
            const isTransaction = item.id === "transaction";
            const statusCode = item.completed ? "[ OK ]" : "[PEND]";

            const content = (
              <div
                className={cn(
                  "flex items-center gap-3 rounded-lg p-3 transition-all",
                  item.completed
                    ? "bg-secondary/20"
                    : "bg-secondary/40 hover:bg-secondary/60"
                )}
              >
                {/* Status code */}
                <span
                  className={cn(
                    "font-mono text-[10px] shrink-0 font-semibold",
                    item.completed ? "text-accent" : "text-primary"
                  )}
                >
                  {statusCode}
                </span>

                {/* Icon */}
                <div
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded",
                    item.completed
                      ? "bg-accent/20 text-accent"
                      : "bg-primary/20 text-primary"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </div>

                {/* Label and description */}
                <div className="flex-1 min-w-0">
                  <p
                    className={cn(
                      "font-display text-xs uppercase tracking-wider",
                      item.completed
                        ? "text-muted-foreground line-through"
                        : "text-foreground"
                    )}
                  >
                    {item.label}
                  </p>
                  <p className="font-mono text-[10px] text-muted-foreground truncate">
                    {item.description}
                  </p>
                </div>

                {/* LED indicator */}
                <StatusLED
                  status={item.completed ? "ok" : "inactive"}
                  size="sm"
                />
              </div>
            );

            if (item.completed) {
              return <li key={item.id}>{content}</li>;
            }

            if (isTransaction) {
              return (
                <li key={item.id}>
                  <button onClick={onAddTransaction} className="w-full text-left">
                    {content}
                  </button>
                </li>
              );
            }

            return (
              <li key={item.id}>
                <Link href={item.href} className="block">
                  {content}
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Sample data buttons */}
        <div className="border-t border-border/50 pt-4">
          {!status?.sampleDataLoaded ? (
            <>
              <Button
                onClick={handleLoadSampleData}
                disabled={loadingSampleData}
                className="w-full retro-button"
              >
                {loadingSampleData ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    <span className="terminal-cursor">LOADING</span>
                  </>
                ) : (
                  "LOAD SAMPLE DATA"
                )}
              </Button>
              <p className="mt-2 text-center font-mono text-[10px] text-muted-foreground">
                GENERATES DEMO TRANSACTIONS FOR TESTING
              </p>
            </>
          ) : (
            <>
              <Button
                onClick={handleClearSampleData}
                disabled={clearingSampleData}
                variant="outline"
                className="w-full border-destructive/30 text-destructive hover:bg-destructive/10"
              >
                {clearingSampleData ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    <span>CLEARING</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="mr-2 h-4 w-4" />
                    PURGE SAMPLE DATA
                  </>
                )}
              </Button>
              <p className="mt-2 text-center font-mono text-[10px] text-muted-foreground">
                REMOVE DEMO RECORDS WHEN READY
              </p>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
