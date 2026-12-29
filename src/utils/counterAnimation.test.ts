import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampProgress,
  easeOutCubic,
  formatCounterPercent,
  formatSignedGrowthPoints,
  interpolateCounterValue,
} from './counterAnimation';

test('clampProgress and easeOutCubic stay bounded and monotonic', () => {
  assert.equal(clampProgress(-0.5), 0);
  assert.equal(clampProgress(1.5), 1);
  assert.equal(clampProgress(Number.NaN), 1);

  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.ok(easeOutCubic(0.5) > 0.5);
  assert.ok(easeOutCubic(0.25) < easeOutCubic(0.75));
});

test('interpolateCounterValue animates counts and decimals cleanly', () => {
  assert.equal(interpolateCounterValue(35, 5, 0, 0), 35);
  assert.equal(interpolateCounterValue(35, 5, 1, 0), 5);
  const midInt = interpolateCounterValue(0, 100, 0.5, 0);
  assert.equal(midInt, 88);

  const midDec = interpolateCounterValue(70.0, 90.0, 0.5, 1);
  assert.equal(midDec, 87.5);

  assert.equal(interpolateCounterValue(5, 0, 0.99999, 0), 0);
});

test('formatting helpers avoid negative zero and render exact signs', () => {
  assert.equal(formatCounterPercent(83.84, 1), '83.8%');
  assert.equal(formatCounterPercent(-0.001, 1), '0.0%');
  assert.equal(formatSignedGrowthPoints(7.14, 1), '+7.1 pts');
  assert.equal(formatSignedGrowthPoints(-2.36, 1), '-2.4 pts');
  assert.equal(formatSignedGrowthPoints(-0.02, 1), '+0.0 pts');
});
