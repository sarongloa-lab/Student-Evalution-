import { useEffect, useRef, useState } from 'react';
import { interpolateCounterValue } from '../utils/counterAnimation';

interface UseAnimatedNumberOptions {
  durationMs?: number;
  decimals?: number;
  enabled?: boolean;
}

export function useAnimatedNumber(
  target: number,
  options: UseAnimatedNumberOptions = {}
): number {
  const { durationMs = 480, decimals = 0, enabled = true } = options;

  const safeTarget = Number.isFinite(target) ? target : 0;
  const [displayValue, setDisplayValue] = useState<number>(safeTarget);
  const currentRef = useRef<number>(safeTarget);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fromValue = currentRef.current;

    if (
      !enabled ||
      prefersReducedMotion ||
      durationMs <= 0 ||
      Math.abs(safeTarget - fromValue) < 1e-6
    ) {
      currentRef.current = safeTarget;
      setDisplayValue(safeTarget);
      return;
    }

    let startTime: number | null = null;

    const tick = (now: number) => {
      if (startTime === null) {
        startTime = now;
      }
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const next = interpolateCounterValue(fromValue, safeTarget, progress, decimals);

      currentRef.current = next;
      setDisplayValue(next);

      if (progress < 1) {
        frameRef.current = requestAnimationFrame(tick);
      } else {
        frameRef.current = null;
      }
    };

    frameRef.current = requestAnimationFrame(tick);

    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, [safeTarget, durationMs, decimals, enabled]);

  return displayValue;
}
