import { useEffect, useState } from 'react';
import { computeCountdown, type CountdownBreakdown } from '../../utils/countdown';

export function useCountdown(targetIso: string): CountdownBreakdown {
  const [breakdown, setBreakdown] = useState<CountdownBreakdown>(() => computeCountdown(targetIso));

  useEffect(() => {
    setBreakdown(computeCountdown(targetIso));
    const timer = window.setInterval(() => {
      setBreakdown(computeCountdown(targetIso));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [targetIso]);

  return breakdown;
}
