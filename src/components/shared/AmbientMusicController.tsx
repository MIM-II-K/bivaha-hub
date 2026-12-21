import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import type { Invitation } from '../../types/invitation';

interface AmbientMusicControllerProps {
  music: Invitation['music'];
  variant?: 'light' | 'dark' | 'nepali';
}

export function AmbientMusicController({
  music,
  variant = 'light',
}: AmbientMusicControllerProps) {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
      }
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  if (!music.enabled) return null;

  const stopPlayback = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    if (ctxRef.current && ctxRef.current.state === 'running') {
      ctxRef.current.suspend().catch(() => {});
    }
    setPlaying(false);
  };

  const startSynthesizedChime = async () => {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!ctxRef.current) {
      ctxRef.current = new AudioCtx();
    }
    const ctx = ctxRef.current;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    // Gentle Raag Yaman pentatonic chime progression (C4, E4, F#4, G4, B4, D5)
    const notes = [261.63, 329.63, 369.99, 392.0, 493.88, 587.33];
    let step = 0;

    const triggerNote = () => {
      if (!ctxRef.current || ctxRef.current.state !== 'running') return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[step % notes.length], now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.035, now + 0.4);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 3.3);
      step += 1;
    };

    triggerNote();
    timerRef.current = window.setInterval(triggerNote, 2800);
    setPlaying(true);
  };

  const togglePlay = async () => {
    if (playing) {
      stopPlayback();
      return;
    }

    if (music.mode === 'external-url' && music.audioUrl) {
      if (!audioRef.current) {
        audioRef.current = new Audio(music.audioUrl);
        audioRef.current.loop = true;
      }
      try {
        await audioRef.current.play();
        setPlaying(true);
      } catch {
        await startSynthesizedChime();
      }
      return;
    }

    await startSynthesizedChime();
  };

  const styleClasses =
    variant === 'dark'
      ? 'border-amber-200/30 bg-black/75 text-amber-100 hover:bg-black'
      : variant === 'nepali'
        ? 'border-[#B88A44]/40 bg-[#F8F3EA]/95 text-[#7E1D1B] hover:bg-white'
        : 'border-stone-300 bg-white/95 text-stone-800 hover:bg-stone-50';

  return (
    <button
      type="button"
      onClick={togglePlay}
      aria-pressed={playing}
      aria-label={playing ? `Pause music: ${music.title}` : `Play music: ${music.title}`}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-medium shadow-sm backdrop-blur-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 ${styleClasses}`}
    >
      {playing ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
      <span className="sm:hidden">{playing ? 'Playing' : 'Music'}</span>
      <span className="hidden sm:inline">{playing ? `Playing · ${music.title}` : 'Play Music'}</span>
    </button>
  );
}
