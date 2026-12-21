import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTO_SCROLL_SPEED_PX_PER_SEC,
  computeAutoScrollStep,
  computeMusicSyncScrollSpeed,
  nextAutoScrollSpeed,
  shouldAutoPauseOnManualScroll,
} from './autoScroll';

test('computeAutoScrollStep accumulates sub-pixel movement and advances smoothly', () => {
  // At 24 px/s and ~16.67ms per frame, single frame yields ~0.4 px (< 1 px)
  const f1 = computeAutoScrollStep({
    currentY: 100,
    maxScrollY: 2000,
    speedPxPerSec: 24,
    dtMs: 16.67,
    carry: 0,
  });
  assert.equal(f1.nextY, 100);
  assert.equal(f1.reachedEnd, false);
  assert.ok(f1.carry > 0.35 && f1.carry < 0.45);

  const f2 = computeAutoScrollStep({
    currentY: f1.nextY,
    maxScrollY: 2000,
    speedPxPerSec: 24,
    dtMs: 16.67,
    carry: f1.carry,
  });
  const f3 = computeAutoScrollStep({
    currentY: f2.nextY,
    maxScrollY: 2000,
    speedPxPerSec: 24,
    dtMs: 16.67,
    carry: f2.carry,
  });
  assert.equal(f3.nextY, 101);
  assert.equal(f3.reachedEnd, false);
});

test('computeAutoScrollStep clamps dt after background tab switch and stops at page end', () => {
  const bigJump = computeAutoScrollStep({
    currentY: 0,
    maxScrollY: 2000,
    speedPxPerSec: 50,
    dtMs: 5000, // clamped to 100ms = 5px
    carry: 0,
  });
  assert.equal(bigJump.nextY, 5);
  assert.equal(bigJump.reachedEnd, false);

  const atEnd = computeAutoScrollStep({
    currentY: 1998,
    maxScrollY: 2000,
    speedPxPerSec: 42,
    dtMs: 100,
    carry: 0,
  });
  assert.equal(atEnd.nextY, 2000);
  assert.equal(atEnd.reachedEnd, true);
  assert.equal(atEnd.carry, 0);
});

test('shouldAutoPauseOnManualScroll distinguishes user scrolling from small programmatic drifts', () => {
  assert.equal(shouldAutoPauseOnManualScroll(500, 512), false);
  assert.equal(shouldAutoPauseOnManualScroll(500, 560), true);
  assert.equal(shouldAutoPauseOnManualScroll(500, 440), true);
});

test('computeMusicSyncScrollSpeed harmonizes gentle pace to audio duration with safe clamps', () => {
  // No duration -> preset default
  assert.equal(
    computeMusicSyncScrollSpeed(null, 3000, 'gentle'),
    AUTO_SCROLL_SPEED_PX_PER_SEC.gentle,
  );
  // Explicit slow / brisk presets ignore auto duration override
  assert.equal(
    computeMusicSyncScrollSpeed(120, 3000, 'slow'),
    AUTO_SCROLL_SPEED_PX_PER_SEC.slow,
  );
  assert.equal(
    computeMusicSyncScrollSpeed(120, 3000, 'brisk'),
    AUTO_SCROLL_SPEED_PX_PER_SEC.brisk,
  );
  // 100s song across 3520px -> 3520 / (100 * 0.88) = 40 px/s
  assert.equal(Math.round(computeMusicSyncScrollSpeed(100, 3520, 'gentle')), 40);
  // Very short song clamps to 95 px/s max
  assert.equal(computeMusicSyncScrollSpeed(5, 3500, 'gentle'), 95);
  // Very long song clamps to 18 px/s min
  assert.equal(computeMusicSyncScrollSpeed(1200, 1200, 'gentle'), 18);
});

test('nextAutoScrollSpeed cycles slow -> gentle -> brisk -> slow', () => {
  assert.equal(nextAutoScrollSpeed('slow'), 'gentle');
  assert.equal(nextAutoScrollSpeed('gentle'), 'brisk');
  assert.equal(nextAutoScrollSpeed('brisk'), 'slow');
});
