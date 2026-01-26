"use client";

import { useState, useEffect } from "react";
import type { Variants, Transition } from "motion/react";

// Framer Motion Variants for retro effects

export const cardBootVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 20,
    scale: 0.95,
  },
  visible: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      delay: i * 0.1,
      duration: 0.4,
      ease: [0.25, 0.46, 0.45, 0.94],
    },
  }),
};

export const terminalLineVariants: Variants = {
  hidden: {
    opacity: 0,
    x: -10,
  },
  visible: (i: number = 0) => ({
    opacity: 1,
    x: 0,
    transition: {
      delay: i * 0.05,
      duration: 0.3,
    },
  }),
};

export const glowHoverVariants: Variants = {
  rest: {
    boxShadow: "0 2px 4px oklch(0 0 0 / 0.04)",
  },
  hover: {
    boxShadow: "0 4px 12px oklch(0 0 0 / 0.1)",
    transition: {
      duration: 0.2,
    },
  },
};

export const dataFlashVariants: Variants = {
  idle: {
    opacity: 1,
  },
  flash: {
    opacity: [1, 0.5, 1],
    transition: {
      duration: 0.3,
    },
  },
};

export const scanlineWipeVariants: Variants = {
  hidden: {
    clipPath: "inset(0 0 100% 0)",
  },
  visible: {
    clipPath: "inset(0 0 0% 0)",
    transition: {
      duration: 0.6,
      ease: "easeOut",
    },
  },
};

export const crtOnVariants: Variants = {
  off: {
    opacity: 0,
    y: 10,
  },
  on: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
      ease: [0.25, 0.46, 0.45, 0.94],
    },
  },
};

export const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.1,
    },
  },
};

export const fadeUpVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 15,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
      ease: "easeOut",
    },
  },
};

// Transition presets
export const springTransition: Transition = {
  type: "spring",
  stiffness: 300,
  damping: 25,
};

export const retroTransition: Transition = {
  duration: 0.3,
  ease: [0.25, 0.46, 0.45, 0.94],
};

// Custom hook for typewriter effect
export function useTypingEffect(
  text: string,
  options: {
    speed?: number;
    delay?: number;
    enabled?: boolean;
  } = {}
) {
  const { speed = 50, delay = 0, enabled = true } = options;
  const [displayText, setDisplayText] = useState("");
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setDisplayText(text);
      setIsComplete(true);
      return;
    }

    setDisplayText("");
    setIsComplete(false);
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const startTimeout = setTimeout(() => {
      let currentIndex = 0;

      intervalId = setInterval(() => {
        if (currentIndex < text.length) {
          setDisplayText(text.slice(0, currentIndex + 1));
          currentIndex++;
        } else {
          clearInterval(intervalId!);
          setIsComplete(true);
        }
      }, speed);
    }, delay);

    return () => {
      clearTimeout(startTimeout);
      if (intervalId) clearInterval(intervalId);
    };
  }, [text, speed, delay, enabled]);

  return { displayText, isComplete };
}

// Custom hook for sequential reveal of items
export function useSequentialReveal(
  itemCount: number,
  options: {
    delay?: number;
    interval?: number;
    enabled?: boolean;
  } = {}
) {
  const { delay = 100, interval = 80, enabled = true } = options;
  const [visibleCount, setVisibleCount] = useState(enabled ? 0 : itemCount);

  useEffect(() => {
    if (!enabled) {
      setVisibleCount(itemCount);
      return;
    }

    setVisibleCount(0);
    let revealIntervalId: ReturnType<typeof setInterval> | null = null;

    const startTimeout = setTimeout(() => {
      let count = 0;
      revealIntervalId = setInterval(() => {
        if (count < itemCount) {
          count++;
          setVisibleCount(count);
        } else {
          clearInterval(revealIntervalId!);
        }
      }, interval);
    }, delay);

    return () => {
      clearTimeout(startTimeout);
      if (revealIntervalId) clearInterval(revealIntervalId);
    };
  }, [itemCount, delay, interval, enabled]);

  return visibleCount;
}

// Hook for number counting animation (for static display, use AnimatedValue component instead)
export function useCountUp(
  target: number,
  options: {
    duration?: number;
    delay?: number;
    enabled?: boolean;
  } = {}
) {
  const { duration = 800, delay = 0, enabled = true } = options;
  const [value, setValue] = useState(enabled ? 0 : target);

  useEffect(() => {
    if (!enabled) {
      setValue(target);
      return;
    }

    let rafId: number | null = null;

    const startTimeout = setTimeout(() => {
      const startTime = Date.now();
      const startValue = 0;

      const animate = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        // Ease out cubic
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = startValue + (target - startValue) * eased;
        setValue(current);

        if (progress < 1) {
          rafId = requestAnimationFrame(animate);
        }
      };

      rafId = requestAnimationFrame(animate);
    }, delay);

    return () => {
      clearTimeout(startTimeout);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [target, duration, delay, enabled]);

  return value;
}

// LED bar segment calculation utility
export function calculateLEDSegments(
  value: number,
  max: number,
  segmentCount: number = 10
): boolean[] {
  // Guard against zero or negative max - return all LEDs off
  if (max <= 0) {
    return Array.from({ length: segmentCount }, () => false);
  }
  const normalizedValue = Math.min(Math.max(value / max, 0), 1);
  const activeCount = Math.round(normalizedValue * segmentCount);
  return Array.from({ length: segmentCount }, (_, i) => i < activeCount);
}
