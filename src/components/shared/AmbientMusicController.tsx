import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useInvitationPlayback } from '../../context/InvitationPlaybackContext';
import type { Invitation } from '../../types/invitation';

interface AmbientMusicControllerProps {
  music: Invitation['music'];
  variant?: 'light' | 'dark' | 'nepali';
}

export function AmbientMusicController({
  music,
  variant = 'light',
}: AmbientMusicControllerProps) {
  const playback = useInvitationPlayback();
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const audioUrlRef = useRef<string | undefined>(undefined);

  const setMusicPlaying = playback?.setMusicPlaying;
  const setAudioDurationSec = playback?.setAudioDurationSec;
  const setAutoScrolling = playback?.setAutoScrolling;
  const registerMusicStarter = playback?.registerMusicStarter;
  const registerMusicStopper = playback?.registerMusicStopper;

  const updatePlayingState = useCallback(
    (next: boolean) => {
      setPlaying(next);
      setMusicPlaying?.(next);
    },
    [setMusicPlaying],
  );

  const stopPlayback = useCallback(() => {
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
    updatePlayingState(false);
  }, [updatePlayingState]);

  const startSynthesizedChime = useCallback(async () => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!ctxRef.current) {
      ctxRef.current = new AudioCtx();
    }
    const ctx = ctxRef.current;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    // Clear any existing interval before starting a fresh loop
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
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

    setAudioDurationSec?.(null);
    triggerNote();
    timerRef.current = window.setInterval(triggerNote, 2800);
    updatePlayingState(true);
  }, [setAudioDurationSec, updatePlayingState]);

  const startPlayback = useCallback(async () => {
    if (!music.enabled) return;

    if (music.mode === 'external-url' && music.audioUrl) {
      if (!audioRef.current || audioUrlRef.current !== music.audioUrl) {
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.src = '';
        }
        const nextAudio = new Audio(music.audioUrl);
        nextAudio.loop = true;
        nextAudio.addEventListener('loadedmetadata', () => {
          if (Number.isFinite(nextAudio.duration) && nextAudio.duration > 0) {
            setAudioDurationSec?.(nextAudio.duration);
          }
        });
        audioRef.current = nextAudio;
        audioUrlRef.current = music.audioUrl;
      }
      if (
        Number.isFinite(audioRef.current.duration) &&
        audioRef.current.duration > 0
      ) {
        setAudioDurationSec?.(audioRef.current.duration);
      }
      try {
        await audioRef.current.play();
        updatePlayingState(true);
      } catch {
        await startSynthesizedChime();
      }
      return;
    }

    await startSynthesizedChime();
  }, [music.enabled, music.mode, music.audioUrl, setAudioDurationSec, startSynthesizedChime, updatePlayingState]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      setMusicPlaying?.(false);
      setAudioDurationSec?.(null);
    };
  }, [setMusicPlaying, setAudioDurationSec]);

  useEffect(() => {
    if (!registerMusicStarter || !registerMusicStopper) return;
    registerMusicStarter(startPlayback);
    registerMusicStopper(stopPlayback);
    return () => {
      registerMusicStarter(null);
      registerMusicStopper(null);
    };
  }, [registerMusicStarter, registerMusicStopper, startPlayback, stopPlayback]);

  useEffect(() => {
    // Stop and reset audio instance whenever the live track URL or mode changes
    if (audioUrlRef.current !== music.audioUrl || music.mode !== 'external-url') {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
        audioRef.current = null;
      }
      if (ctxRef.current && ctxRef.current.state === 'running') {
        ctxRef.current.suspend().catch(() => {});
      }
      audioUrlRef.current = music.audioUrl;
      setAudioDurationSec?.(null);
      updatePlayingState(false);
    }
  }, [music.audioUrl, music.mode, setAudioDurationSec, updatePlayingState]);

  if (!music.enabled) return null;

  const togglePlay = async () => {
    if (playing) {
      stopPlayback();
      // Stopping music from the header also stops auto-scroll together
      setAutoScrolling?.(false);
      return;
    }

    await startPlayback();

    // Starting music automatically starts gentle downward auto-scroll
    // unless the visitor prefers reduced motion.
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReducedMotion) {
      const maxScrollY = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      if (window.scrollY >= maxScrollY - 4) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      setAutoScrolling?.(true);
    }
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
      className={`inline-flex min-h-[38px] sm:min-h-0 items-center gap-1.5 rounded-full border px-3 sm:px-3.5 py-1.5 sm:py-2 text-xs font-medium shadow-sm backdrop-blur-sm transition active:scale-[0.97] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 ${styleClasses}`}
    >
      {playing ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
      <span className="sm:hidden">{playing ? 'Playing' : 'Music'}</span>
      <span className="hidden sm:inline">{playing ? `Playing · ${music.title}` : 'Play Music'}</span>
    </button>
  );
}
