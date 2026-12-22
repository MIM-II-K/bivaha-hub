import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { ActiveLanguage, GalleryItem } from '../../types/invitation';
import { pickText } from './bilingual';
import { ImageWithFallback } from './ImageWithFallback';

interface AccessibleLightboxProps {
  items: GalleryItem[];
  activeIndex: number | null;
  activeLanguage: ActiveLanguage;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}

export function AccessibleLightbox({
  items,
  activeIndex,
  activeLanguage,
  onClose,
  onNavigate,
}: AccessibleLightboxProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (activeIndex === null) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNavigate((activeIndex + 1) % items.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onNavigate((activeIndex - 1 + items.length) % items.length);
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      prevFocus?.focus?.();
    };
  }, [activeIndex, items.length, onClose, onNavigate]);

  if (activeIndex === null || !items[activeIndex]) return null;
  const item = items[activeIndex];
  const caption = pickText(item.caption, activeLanguage);

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || items.length <= 1) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      if (dx < 0) {
        onNavigate((activeIndex + 1) % items.length);
      } else {
        onNavigate((activeIndex - 1 + items.length) % items.length);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={caption || 'Gallery media preview'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-3 sm:p-8"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92dvh] w-full max-w-5xl flex-col items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex w-full items-center justify-between text-white/90">
          <span className="text-xs font-mono-tabular tracking-widest uppercase">
            {activeIndex + 1} / {items.length}
            {items.length > 1 && (
              <span className="ml-2 font-sans-ui normal-case tracking-normal text-white/55 sm:hidden">
                · Swipe
              </span>
            )}
          </span>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close gallery preview"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white transition-colors hover:bg-white hover:text-black active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative flex max-h-[75dvh] w-full items-center justify-center overflow-hidden rounded-xl bg-neutral-950"
        >
          {item.mediaType === 'video' ? (
            <video
              src={item.url}
              controls
              playsInline
              className="max-h-[75dvh] w-auto max-w-full"
            />
          ) : (
            <ImageWithFallback
              src={item.url}
              alt={caption || `Wedding gallery photograph ${activeIndex + 1}`}
              eager
              className="max-h-[75dvh] w-auto max-w-full object-contain select-none"
            />
          )}

          {items.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => onNavigate((activeIndex - 1 + items.length) % items.length)}
                aria-label="Previous gallery item"
                className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white transition-colors hover:bg-white hover:text-black active:scale-95 focus-visible:outline-2 focus-visible:outline-white"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate((activeIndex + 1) % items.length)}
                aria-label="Next gallery item"
                className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white transition-colors hover:bg-white hover:text-black active:scale-95 focus-visible:outline-2 focus-visible:outline-white"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        {caption && (
          <p className="mt-3 sm:mt-4 max-w-2xl px-2 text-center text-sm text-white/85">
            {caption}
          </p>
        )}
      </div>
    </div>
  );
}
