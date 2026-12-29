export function clampProgress(progress: number): number {
  if (!Number.isFinite(progress)) return 1;
  if (progress <= 0) return 0;
  if (progress >= 1) return 1;
  return progress;
}

export function easeOutCubic(progress: number): number {
  const t = clampProgress(progress);
  return 1 - Math.pow(1 - t, 3);
}

export function interpolateCounterValue(
  from: number,
  to: number,
  progress: number,
  decimals = 0
): number {
  if (!Number.isFinite(to)) return 0;
  if (!Number.isFinite(from)) return to;

  const clamped = clampProgress(progress);
  if (clamped >= 1 || Math.abs(to - from) < 1e-9) {
    return to;
  }

  const eased = easeOutCubic(clamped);
  const raw = from + (to - from) * eased;
  const factor = Math.pow(10, Math.max(0, decimals));
  const rounded = Math.round(raw * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatCounterPercent(value: number, decimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  const normalized = Math.abs(safe) < 0.5 * Math.pow(10, -decimals) ? 0 : safe;
  return `${normalized.toFixed(decimals)}%`;
}

export function formatSignedGrowthPoints(value: number, decimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  const threshold = 0.5 * Math.pow(10, -decimals);
  const normalized = Math.abs(safe) < threshold ? 0 : safe;
  const sign = normalized >= 0 ? '+' : '';
  return `${sign}${normalized.toFixed(decimals)} pts`;
}
