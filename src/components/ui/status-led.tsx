"use client";

import { cn } from "@/lib/utils";

type LEDStatus = "ok" | "warning" | "error" | "inactive";

interface StatusLEDProps {
  status: LEDStatus;
  size?: "sm" | "md" | "lg";
  label?: string;
  className?: string;
}

const sizeClasses = {
  sm: "w-2 h-2",
  md: "w-2.5 h-2.5",
  lg: "w-3 h-3",
};

const statusClasses = {
  ok: "status-led-ok",
  warning: "status-led-warning",
  error: "status-led-error",
  inactive: "bg-muted",
};

export function StatusLED({ status, size = "md", label, className }: StatusLEDProps) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div
        className={cn(
          "status-led rounded-full",
          sizeClasses[size],
          statusClasses[status],
          status === "inactive" && "animate-none"
        )}
        role="status"
        aria-label={`Status: ${status}`}
      />
      {label && (
        <span className="font-display text-[10px] uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
      )}
    </div>
  );
}

interface StatusLEDGroupProps {
  items: Array<{
    status: LEDStatus;
    label: string;
  }>;
  className?: string;
}

export function StatusLEDGroup({ items, className }: StatusLEDGroupProps) {
  return (
    <div className={cn("flex items-center gap-4", className)}>
      {items.map((item) => (
        <StatusLED key={`${item.label}-${item.status}`} status={item.status} label={item.label} size="sm" />
      ))}
    </div>
  );
}
