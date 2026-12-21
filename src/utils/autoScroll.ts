export type AutoScrollSpeed = 'slow' | 'gentle' | 'brisk';

export const AUTO_SCROLL_SPEED_PX_PER_SEC: Record<AutoScrollSpeed, number> = {
  slow: 24,
  gentle: 42,
  brisk: 72,
};

export const AUTO_SCROLL_SPEED_LABELS: Record<AutoScrollSpeed, string> = {
  slow: 'Slow',
  gentle: 'Gentle',
  brisk: 'Brisk',
};

export const AUTO_SCROLL_SPEED_ORDER: AutoScrollSpeed[] = ['slow', 'gentle', 'brisk'];

export function nextAutoScrollSpeed(current: AutoScrollSpeed): AutoScrollSpeed {
  const idx = AUTO_SCROLL_SPEED_ORDER.indexOf(current);
  if (idx === -1) return 'gentle';
  return AUTO_SCROLL_SPEED_ORDER[(idx + 1) % AUTO_SCROLL_SPEED_ORDER.length];
}

export interface AutoScrollStepInput {
  currentY: number;
  maxScrollY: number;
  speedPxPerSec: number;
  dtMs: number;
  carry: number;
}

export interface AutoScrollStepResult {
  nextY: number;
  carry: number;
  reachedEnd: boolean;
}

/**
 * Pure frame step calculator with sub-pixel carry accumulation so slow smooth
 * scrolling advances cleanly even when browsers round scroll positions to integers.
 */
export function computeAutoScrollStep({
  currentY,
  maxScrollY,
  speedPxPerSec,
  dtMs,
  carry,
}: AutoScrollStepInput): AutoScrollStepResult {
  const safeMax = Math.max(0, maxScrollY);
  const safeCurrent = Math.max(0, Math.min(currentY, safeMax));

  if (safeMax <= 1 || safeCurrent >= safeMax - 1) {
    return { nextY: safeMax, carry: 0, reachedEnd: true };
  }

  // Clamp frame delta to avoid huge jumps after switching browser tabs
  const clampedDtSec = Math.min(0.1, Math.max(0, dtMs / 1000));
  const safeSpeed = Math.max(0, speedPxPerSec);
  const deltaFloat = safeSpeed * clampedDtSec + carry;
  const wholePx = Math.floor(deltaFloat);
  const nextCarry = deltaFloat - wholePx;

  if (wholePx <= 0) {
    return { nextY: safeCurrent, carry: nextCarry, reachedEnd: false };
  }

  const nextY = Math.min(safeMax, safeCurrent + wholePx);
  const reachedEnd = nextY >= safeMax - 1;
  return {
    nextY,
    carry: reachedEnd ? 0 : nextCarry,
    reachedEnd,
  };
}

/**
 * Detects whether a scroll position delta came from the user rather than the
 * auto-scroll loop so manual reading pauses auto-scroll smoothly.
 */
export function shouldAutoPauseOnManualScroll(
  lastProgrammaticY: number,
  currentY: number,
  thresholdPx = 28,
): boolean {
  return Math.abs(currentY - lastProgrammaticY) > thresholdPx;
}

/**
 * When a real song with a finite duration is playing and the user has selected
 * the balanced "gentle" default pace, harmonize the scroll speed to flow across
 * the song length while keeping reading speed within a comfortable range.
 */
export function computeMusicSyncScrollSpeed(
  audioDurationSec: number | null | undefined,
  maxScrollY: number,
  preset: AutoScrollSpeed,
): number {
  const baseSpeed = AUTO_SCROLL_SPEED_PX_PER_SEC[preset];
  if (
    preset !== 'gentle' ||
    !audioDurationSec ||
    !Number.isFinite(audioDurationSec) ||
    audioDurationSec <= 0 ||
    maxScrollY <= 100
  ) {
    return baseSpeed;
  }

  // Target finishing the tour at ~88% of the song so closing note lands gently before track end
  const syncedSpeed = maxScrollY / (audioDurationSec * 0.88);
  return Math.min(95, Math.max(18, syncedSpeed));
}
