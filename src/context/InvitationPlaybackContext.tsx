import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import {
  nextAutoScrollSpeed,
  type AutoScrollSpeed,
} from '../utils/autoScroll';

interface InvitationPlaybackContextValue {
  musicPlaying: boolean;
  setMusicPlaying: (playing: boolean) => void;
  audioDurationSec: number | null;
  setAudioDurationSec: (duration: number | null) => void;
  autoScrolling: boolean;
  setAutoScrolling: (active: boolean) => void;
  scrollSpeed: AutoScrollSpeed;
  setScrollSpeed: (speed: AutoScrollSpeed) => void;
  cycleScrollSpeed: () => void;
  registerMusicStarter: (fn: (() => Promise<void> | void) | null) => void;
  registerMusicStopper: (fn: (() => void) | null) => void;
  requestStartMusic: () => void;
  requestStopMusic: () => void;
}

const InvitationPlaybackContext = createContext<InvitationPlaybackContextValue | null>(null);

export function InvitationPlaybackProvider({ children }: { children: ReactNode }) {
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [audioDurationSec, setAudioDurationSec] = useState<number | null>(null);
  const [autoScrolling, setAutoScrolling] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState<AutoScrollSpeed>('gentle');

  const musicStarterRef = useRef<(() => Promise<void> | void) | null>(null);
  const musicStopperRef = useRef<(() => void) | null>(null);

  const registerMusicStarter = useCallback((fn: (() => Promise<void> | void) | null) => {
    musicStarterRef.current = fn;
  }, []);

  const registerMusicStopper = useCallback((fn: (() => void) | null) => {
    musicStopperRef.current = fn;
  }, []);

  const requestStartMusic = useCallback(() => {
    musicStarterRef.current?.();
  }, []);

  const requestStopMusic = useCallback(() => {
    musicStopperRef.current?.();
  }, []);

  const cycleScrollSpeed = useCallback(() => {
    setScrollSpeed((prev) => nextAutoScrollSpeed(prev));
  }, []);

  return (
    <InvitationPlaybackContext.Provider
      value={{
        musicPlaying,
        setMusicPlaying,
        audioDurationSec,
        setAudioDurationSec,
        autoScrolling,
        setAutoScrolling,
        scrollSpeed,
        setScrollSpeed,
        cycleScrollSpeed,
        registerMusicStarter,
        registerMusicStopper,
        requestStartMusic,
        requestStopMusic,
      }}
    >
      {children}
    </InvitationPlaybackContext.Provider>
  );
}

export function useInvitationPlayback() {
  return useContext(InvitationPlaybackContext);
}
