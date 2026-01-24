"use client";

import { SessionProvider } from "next-auth/react";
import { ReactNode } from "react";
import { UserSettingsProvider } from "@/hooks/use-user-settings";

// Note: MotionConfig removed from global providers to reduce bundle size (~50KB)
// Components that need animations can import from motion/react directly
// The motion library still respects system-level reduced motion preferences

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <UserSettingsProvider>{children}</UserSettingsProvider>
    </SessionProvider>
  );
}
