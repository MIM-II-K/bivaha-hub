import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronsDown, Gauge, Pause } from 'lucide-react';
import { useInvitationPlayback } from '../../context/InvitationPlaybackContext';
import {
  AUTO_SCROLL_SPEED_LABELS,
  AUTO_SCROLL_SPEED_ORDER,
  computeAutoScrollStep,
  computeMusicSyncScrollSpeed,
  type AutoScrollSpeed,
} from '../../utils/autoScroll';

interface AutoScrollControllerProps {
  musicEnabled: boolean;
  suspended?: boolean;
}

const AUTO_FADE_INITIAL_MS = 3200;
const AUTO_FADE_AFTER_SELECT_MS = 1100;
const AUTO_FADE_REOPEN_MS = 4500;

function isInsideAutoScrollControls(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest('[data-autoscroll-controls]'));
}

export function AutoScrollController({
  musicEnabled,
  suspended = false,
}: AutoScrollControllerProps) {
  const playback = useInvitationPlayback();
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);
  const carryRef = useRef(0);
  const virtualYRef = useRef(0);
  const fadeTimerRef = useRef<number | null>(null);
  const [speedBarOpen, setSpeedBarOpen] = useState(false);

  const autoScrolling = playback?.autoScrolling ?? false;
  const scrollSpeed = playback?.scrollSpeed ?? 'gentle';
  const audioDurationSec = playback?.audioDurationSec ?? null;
  const musicPlaying = playback?.musicPlaying ?? false;
  const setAutoScrolling = playback?.setAutoScrolling;
  const setScrollSpeed = playback?.setScrollSpeed;
  const requestStartMusic = playback?.requestStartMusic;
  const cycleScrollSpeed = playback?.cycleScrollSpeed;

  const clearFadeTimer = useCallback(() => {
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
  }, []);

  const showSpeedBarTemporarily = useCallback(
    (durationMs: number) => {
      clearFadeTimer();
      setSpeedBarOpen(true);
      fadeTimerRef.current = window.setTimeout(() => {
        setSpeedBarOpen(false);
        fadeTimerRef.current = null;
      }, durationMs);
    },
    [clearFadeTimer],
  );

  // Automatically pop up the speed bar when auto-scroll starts, then fade it out smoothly
  useEffect(() => {
    if (autoScrolling && !suspended) {
      showSpeedBarTemporarily(AUTO_FADE_INITIAL_MS);
    } else {
      clearFadeTimer();
      setSpeedBarOpen(false);
    }
    return clearFadeTimer;
  }, [autoScrolling, suspended, showSpeedBarTemporarily, clearFadeTimer]);

  // Pause auto-scroll automatically when a modal/lightbox opens
  useEffect(() => {
    if (suspended && autoScrolling) {
      setAutoScrolling?.(false);
    }
  }, [suspended, autoScrolling, setAutoScrolling]);

  // Smooth requestAnimationFrame scroll loop synced with music duration
  useEffect(() => {
    if (!autoScrolling || suspended) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameRef.current = null;
      carryRef.current = 0;
      return;
    }

    virtualYRef.current = window.scrollY;

    const pauseOnUserIntent = () => {
      setAutoScrolling?.(false);
    };

    const handleTouchStart = (e: TouchEvent) => {
      // Never pause when the guest taps Pause, Speed toggle, or a speed button
      if (isInsideAutoScrollControls(e.target)) return;
      pauseOnUserIntent();
    };

    const handleWheel = (e: WheelEvent) => {
      if (isInsideAutoScrollControls(e.target)) return;
      pauseOnUserIntent();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        pauseOnUserIntent();
        return;
      }
      if (
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp' ||
        e.key === 'PageDown' ||
        e.key === 'PageUp' ||
        e.key === 'Home' ||
        e.key === 'End' ||
        (e.key === ' ' && tag !== 'button')
      ) {
        pauseOnUserIntent();
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        pauseOnUserIntent();
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (isInsideAutoScrollControls(e.target)) return;
      // Detect scrollbar drag along the right viewport edge
      if (e.clientX >= document.documentElement.clientWidth - 2) {
        pauseOnUserIntent();
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('focusin', handleFocusIn);
    window.addEventListener('pointerdown', handlePointerDown);

    const step = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const dtMs = now - lastFrameRef.current;
      lastFrameRef.current = now;

      const maxScrollY = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      const effectiveSpeed = computeMusicSyncScrollSpeed(
        musicPlaying ? audioDurationSec : null,
        maxScrollY,
        scrollSpeed,
      );

      const { nextY, carry, reachedEnd } = computeAutoScrollStep({
        currentY: virtualYRef.current,
        maxScrollY,
        speedPxPerSec: effectiveSpeed,
        dtMs,
        carry: carryRef.current,
      });

      carryRef.current = carry;
      if (nextY !== virtualYRef.current) {
        virtualYRef.current = nextY;
        window.scrollTo({ top: nextY, behavior: 'auto' });
      }

      if (reachedEnd) {
        setAutoScrolling?.(false);
        return;
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameRef.current = null;
      carryRef.current = 0;
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [autoScrolling, suspended, scrollSpeed, audioDurationSec, musicPlaying, setAutoScrolling]);

  if (!playback) return null;

  const handleToggle = () => {
    if (autoScrolling) {
      setAutoScrolling?.(false);
      return;
    }

    const maxScrollY = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight,
    );
    if (window.scrollY >= maxScrollY - 4) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      virtualYRef.current = 0;
    }

    setAutoScrolling?.(true);
    if (musicEnabled && !musicPlaying) {
      requestStartMusic?.();
    }
  };

  const handleSelectSpeed = (speed: AutoScrollSpeed) => {
    setScrollSpeed?.(speed);
    // Keep the chosen speed visible briefly, then fade the bar away smoothly
    showSpeedBarTemporarily(AUTO_FADE_AFTER_SELECT_MS);
  };

  const handleToggleSpeedBar = () => {
    if (speedBarOpen) {
      clearFadeTimer();
      setSpeedBarOpen(false);
    } else {
      showSpeedBarTemporarily(AUTO_FADE_REOPEN_MS);
    }
  };

  if (autoScrolling) {
    return (
      <>
        {/* Mobile floating speed bar: pops up automatically on start or toggle, then fades out smoothly */}
        <div
          data-autoscroll-controls
          role="group"
          aria-label="Auto-scroll speed selector"
          aria-hidden={!speedBarOpen}
          className={`fixed left-3 right-3 bottom-[calc(4.4rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-sm items-center justify-between gap-2 rounded-2xl border border-stone-200/95 bg-white/95 px-2.5 py-2 shadow-lg backdrop-blur-md transition-all duration-300 ease-out sm:hidden ${
            speedBarOpen
              ? 'translate-y-0 scale-100 opacity-100 pointer-events-auto'
              : 'translate-y-2 scale-[0.98] opacity-0 pointer-events-none'
          }`}
        >
          <span className="inline-flex shrink-0 items-center gap-1 pl-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
            <Gauge className="h-3.5 w-3.5 text-[#7E1D1B]" />
            <span>Speed</span>
          </span>
          <div className="grid flex-1 grid-cols-3 gap-1">
            {AUTO_SCROLL_SPEED_ORDER.map((speed) => {
              const active = scrollSpeed === speed;
              return (
                <button
                  key={speed}
                  type="button"
                  tabIndex={speedBarOpen ? 0 : -1}
                  onClick={() => handleSelectSpeed(speed)}
                  aria-pressed={active}
                  aria-label={`Set auto-scroll speed to ${AUTO_SCROLL_SPEED_LABELS[speed]}`}
                  className={`min-h-[38px] rounded-xl px-2 text-xs font-semibold transition active:scale-[0.97] ${
                    active
                      ? 'bg-[#7E1D1B] text-white shadow-xs'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {AUTO_SCROLL_SPEED_LABELS[speed]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile bottom-dock Pause + Speed toggle button & Desktop split pill */}
        <div
          data-autoscroll-controls
          role="group"
          aria-label="Auto-scroll playback controls"
          className="inline-flex min-h-[44px] sm:min-h-0 w-full sm:w-auto items-stretch overflow-hidden rounded-xl sm:rounded-full border border-stone-300/90 bg-white text-stone-900 shadow-sm sm:shadow-md"
        >
          <button
            type="button"
            onClick={handleToggle}
            aria-pressed="true"
            aria-label="Pause auto-scroll"
            className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1 px-2 sm:px-3 py-2 text-xs font-semibold sm:font-medium transition hover:bg-stone-100 active:bg-stone-100 whitespace-nowrap"
          >
            <Pause className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-[#7E1D1B] shrink-0" />
            <span>Pause</span>
          </button>

          {/* Mobile: reopen/toggle floating speed bar */}
          <button
            type="button"
            onClick={handleToggleSpeedBar}
            aria-expanded={speedBarOpen}
            aria-label={`Adjust auto-scroll speed (currently ${AUTO_SCROLL_SPEED_LABELS[scrollSpeed]})`}
            className={`inline-flex sm:hidden w-10 shrink-0 items-center justify-center border-l border-stone-200 transition active:scale-95 ${
              speedBarOpen ? 'bg-[#7E1D1B]/10 text-[#7E1D1B]' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Gauge className="h-4 w-4" />
          </button>

          {/* Desktop: inline speed cycle pill */}
          <button
            type="button"
            onClick={() => cycleScrollSpeed?.()}
            aria-label={`Change auto-scroll speed (currently ${AUTO_SCROLL_SPEED_LABELS[scrollSpeed]})`}
            className="hidden sm:inline-flex items-center border-l border-stone-200 px-2.5 py-2 text-[11px] font-semibold text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
          >
            {AUTO_SCROLL_SPEED_LABELS[scrollSpeed]}
          </button>
        </div>
      </>
    );
  }

  return (
    <button
      data-autoscroll-controls
      type="button"
      onClick={handleToggle}
      aria-pressed="false"
      aria-label={musicEnabled ? 'Start auto-scroll with music' : 'Start auto-scroll'}
      className="inline-flex min-h-[44px] sm:min-h-0 w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl sm:rounded-full border border-stone-300/90 bg-white px-3 sm:px-3.5 py-2 text-xs font-semibold sm:font-medium text-stone-900 shadow-sm sm:shadow-md transition hover:bg-stone-50 active:scale-[0.98] whitespace-nowrap"
    >
      <ChevronsDown className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-[#7E1D1B] shrink-0" />
      <span className="sm:hidden">Scroll</span>
      <span className="hidden sm:inline">Auto-Scroll</span>
    </button>
  );
}
