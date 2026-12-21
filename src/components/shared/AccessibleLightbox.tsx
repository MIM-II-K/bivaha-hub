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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={caption || 'Gallery media preview'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 sm:p-8"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-5xl flex-col items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex w-full items-center justify-between text-white/90">
          <span className="text-xs font-mono-tabular tracking-widest uppercase">
            {activeIndex + 1} / {items.length}
          </span>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close gallery preview"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white transition-colors hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative flex max-h-[75vh] w-full items-center justify-center overflow-hidden rounded-lg bg-neutral-950">
          {item.mediaType === 'video' ? (
            <video
              src={item.url}
              controls
              playsInline
              className="max-h-[75vh] w-auto max-w-full"
            />
          ) : (
            <ImageWithFallback
              src={item.url}
              alt={caption || `Wedding gallery photograph ${activeIndex + 1}`}
              eager
              className="max-h-[75vh] w-auto max-w-full object-contain"
            />
          )}

          {items.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => onNavigate((activeIndex - 1 + items.length) % items.length)}
                aria-label="Previous gallery item"
                className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white transition-colors hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-white"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate((activeIndex + 1) % items.length)}
                aria-label="Next gallery item"
                className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white transition-colors hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-white"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        {caption && (
          <p className="mt-4 max-w-2xl text-center text-sm text-white/85">
            {caption}
          </p>
        )}
      </div>
    </div>
  );
}
