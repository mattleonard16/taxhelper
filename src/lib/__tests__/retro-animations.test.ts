import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import {
  useTypingEffect,
  useSequentialReveal,
  useCountUp,
  calculateLEDSegments,
} from "../retro-animations";

describe("calculateLEDSegments", () => {
  it("returns all segments off when max is 0", () => {
    const result = calculateLEDSegments(50, 0, 10);
    expect(result).toEqual(Array(10).fill(false));
  });

  it("returns all segments off when max is negative", () => {
    const result = calculateLEDSegments(50, -100, 10);
    expect(result).toEqual(Array(10).fill(false));
  });

  it("returns all segments on when value equals max", () => {
    const result = calculateLEDSegments(100, 100, 10);
    expect(result).toEqual(Array(10).fill(true));
  });

  it("returns all segments off when value is 0", () => {
    const result = calculateLEDSegments(0, 100, 10);
    expect(result).toEqual(Array(10).fill(false));
  });

  it("returns half segments on when value is 50% of max", () => {
    const result = calculateLEDSegments(50, 100, 10);
    // 5 segments should be active
    expect(result.filter(Boolean).length).toBe(5);
    expect(result.slice(0, 5).every(Boolean)).toBe(true);
    expect(result.slice(5).every((v) => !v)).toBe(true);
  });

  it("clamps value above max to 100%", () => {
    const result = calculateLEDSegments(200, 100, 10);
    expect(result).toEqual(Array(10).fill(true));
  });

  it("clamps negative value to 0%", () => {
    const result = calculateLEDSegments(-50, 100, 10);
    expect(result).toEqual(Array(10).fill(false));
  });

  it("uses default segment count of 10", () => {
    const result = calculateLEDSegments(50, 100);
    expect(result.length).toBe(10);
  });

  it("supports custom segment count", () => {
    const result = calculateLEDSegments(50, 100, 5);
    expect(result.length).toBe(5);
    expect(result.filter(Boolean).length).toBe(3); // Rounds 2.5 to 3
  });
});

describe("useTypingEffect", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows full text immediately when disabled", () => {
    const { result } = renderHook(() =>
      useTypingEffect("Hello", { enabled: false })
    );

    expect(result.current.displayText).toBe("Hello");
    expect(result.current.isComplete).toBe(true);
  });

  it("starts with empty text when enabled", () => {
    const { result } = renderHook(() =>
      useTypingEffect("Hello", { enabled: true, speed: 50 })
    );

    expect(result.current.displayText).toBe("");
    expect(result.current.isComplete).toBe(false);
  });

  it("types text character by character", async () => {
    const { result } = renderHook(() =>
      useTypingEffect("Hi", { enabled: true, speed: 50, delay: 0 })
    );

    expect(result.current.displayText).toBe("");

    // Wait for first character
    await act(async () => {
      vi.advanceTimersByTime(50);
    });
    expect(result.current.displayText).toBe("H");

    // Wait for second character
    await act(async () => {
      vi.advanceTimersByTime(50);
    });
    expect(result.current.displayText).toBe("Hi");

    // Wait for completion check (one more interval tick)
    await act(async () => {
      vi.advanceTimersByTime(50);
    });
    expect(result.current.isComplete).toBe(true);
  });

  it("clears interval on unmount before animation completes", () => {
    const clearIntervalSpy = vi.spyOn(global, "clearInterval");
    const clearTimeoutSpy = vi.spyOn(global, "clearTimeout");

    const { unmount } = renderHook(() =>
      useTypingEffect("Hello World", { enabled: true, speed: 100, delay: 0 })
    );

    // Start the animation - interval is now running
    act(() => {
      vi.advanceTimersByTime(100); // One character typed
    });

    // Unmount before completion
    unmount();

    // Should have cleared both timeout and interval
    expect(clearTimeoutSpy).toHaveBeenCalled();
    expect(clearIntervalSpy).toHaveBeenCalled();
  });

  it("respects delay before starting", async () => {
    const { result } = renderHook(() =>
      useTypingEffect("A", { enabled: true, speed: 50, delay: 200 })
    );

    // Before delay
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current.displayText).toBe("");

    // After delay + first interval
    await act(async () => {
      vi.advanceTimersByTime(150);
    });
    expect(result.current.displayText).toBe("A");
  });
});

describe("useSequentialReveal", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows all items immediately when disabled", () => {
    const { result } = renderHook(() =>
      useSequentialReveal(5, { enabled: false })
    );

    expect(result.current).toBe(5);
  });

  it("starts with 0 visible when enabled", () => {
    const { result } = renderHook(() =>
      useSequentialReveal(5, { enabled: true, interval: 50 })
    );

    expect(result.current).toBe(0);
  });

  it("reveals items one by one", async () => {
    const { result } = renderHook(() =>
      useSequentialReveal(3, { enabled: true, interval: 50, delay: 0 })
    );

    expect(result.current).toBe(0);

    await act(async () => {
      vi.advanceTimersByTime(50);
    });
    expect(result.current).toBe(1);

    await act(async () => {
      vi.advanceTimersByTime(50);
    });
    expect(result.current).toBe(2);

    await act(async () => {
      vi.advanceTimersByTime(50);
    });
    expect(result.current).toBe(3);
  });

  it("clears interval on unmount", () => {
    const clearIntervalSpy = vi.spyOn(global, "clearInterval");
    const clearTimeoutSpy = vi.spyOn(global, "clearTimeout");

    const { unmount } = renderHook(() =>
      useSequentialReveal(10, { enabled: true, interval: 50, delay: 0 })
    );

    // Reveal some items - interval is now running
    act(() => {
      vi.advanceTimersByTime(100);
    });

    unmount();

    // Should have cleared both timeout and interval
    expect(clearTimeoutSpy).toHaveBeenCalled();
    expect(clearIntervalSpy).toHaveBeenCalled();
  });
});

describe("useCountUp", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows target value immediately when disabled", () => {
    const { result } = renderHook(() => useCountUp(100, { enabled: false }));

    expect(result.current).toBe(100);
  });

  it("starts at 0 when enabled", () => {
    const { result } = renderHook(() =>
      useCountUp(100, { enabled: true, duration: 500 })
    );

    expect(result.current).toBe(0);
  });

  it("cancels animation frame on unmount", () => {
    const cancelAnimationFrameSpy = vi.spyOn(global, "cancelAnimationFrame");
    const clearTimeoutSpy = vi.spyOn(global, "clearTimeout");

    const { unmount } = renderHook(() =>
      useCountUp(100, { enabled: true, duration: 1000, delay: 0 })
    );

    // Start the animation - RAF is now scheduled
    act(() => {
      vi.advanceTimersByTime(100);
    });

    unmount();

    // Should have cleared timeout and cancelled animation frame
    expect(clearTimeoutSpy).toHaveBeenCalled();
    expect(cancelAnimationFrameSpy).toHaveBeenCalled();
  });

  it("respects delay before starting", async () => {
    const { result } = renderHook(() =>
      useCountUp(100, { enabled: true, duration: 500, delay: 200 })
    );

    // Before delay
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current).toBe(0);
  });
});
