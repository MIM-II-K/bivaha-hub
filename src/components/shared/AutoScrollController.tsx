import { useEffect, useRef } from 'react';
import { ChevronsDown, Pause } from 'lucide-react';
import { useInvitationPlayback } from '../../context/InvitationPlaybackContext';
import {
  AUTO_SCROLL_SPEED_LABELS,
  computeAutoScrollStep,
  computeMusicSyncScrollSpeed,
} from '../../utils/autoScroll';

interface AutoScrollControllerProps {
  musicEnabled: boolean;
  suspended?: boolean;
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

  const autoScrolling = playback?.autoScrolling ?? false;
  const scrollSpeed = playback?.scrollSpeed ?? 'gentle';
  const audioDurationSec = playback?.audioDurationSec ?? null;
  const musicPlaying = playback?.musicPlaying ?? false;
  const setAutoScrolling = playback?.setAutoScrolling;
  const requestStartMusic = playback?.requestStartMusic;
  const cycleScrollSpeed = playback?.cycleScrollSpeed;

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
      // Detect scrollbar drag along the right viewport edge
      if (e.clientX >= document.documentElement.clientWidth - 2) {
        pauseOnUserIntent();
      }
    };

    window.addEventListener('wheel', pauseOnUserIntent, { passive: true });
    window.addEventListener('touchstart', pauseOnUserIntent, { passive: true });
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
      window.removeEventListener('wheel', pauseOnUserIntent);
      window.removeEventListener('touchstart', pauseOnUserIntent);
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

  if (autoScrolling) {
    return (
      <div
        role="group"
        aria-label="Auto-scroll playback controls"
        className="inline-flex items-center overflow-hidden rounded-full border border-stone-300/90 bg-white/95 text-stone-900 shadow-md backdrop-blur-sm"
      >
        <button
          type="button"
          onClick={handleToggle}
          aria-pressed="true"
          aria-label="Pause auto-scroll"
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition hover:bg-stone-100"
        >
          <Pause className="h-3.5 w-3.5 text-[#7E1D1B]" />
          <span>Pause</span>
        </button>
        <button
          type="button"
          onClick={() => cycleScrollSpeed?.()}
          aria-label={`Change auto-scroll speed (currently ${AUTO_SCROLL_SPEED_LABELS[scrollSpeed]})`}
          className="border-l border-stone-200 px-2.5 py-2 text-[11px] font-semibold text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
        >
          {AUTO_SCROLL_SPEED_LABELS[scrollSpeed]}
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed="false"
      aria-label={musicEnabled ? 'Start auto-scroll with music' : 'Start auto-scroll'}
      className="inline-flex items-center gap-1.5 rounded-full border border-stone-300/80 bg-white/95 px-3 sm:px-3.5 py-2 text-xs font-medium text-stone-900 shadow-md backdrop-blur-sm transition hover:bg-white hover:shadow-lg whitespace-nowrap"
    >
      <ChevronsDown className="h-3.5 w-3.5 text-[#7E1D1B]" />
      <span className="sm:hidden">Scroll</span>
      <span className="hidden sm:inline">Auto-Scroll</span>
    </button>
  );
}
