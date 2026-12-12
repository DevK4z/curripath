import { useState, useEffect } from 'react';
import { TraceEvent } from './types';

const never = () => false;

/** `skip`: steps that Next, Previous and Play pass over; the slider still reaches them. */
export function useTracePlayer(trace: TraceEvent[], skip: (step: number) => boolean = never) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1); // 0.25, 0.5, 1, 2, 4
  
  const after = (s: number) => { let to = s + 1; while (to < trace.length - 1 && skip(to)) to++; return to; };
  const before = (s: number) => { let to = s - 1; while (to > 0 && skip(to)) to--; return to; };

  useEffect(() => {
    if (!isPlaying || trace.length === 0) return;
    const interval = setInterval(() => {
      setCurrentStep(prev => {
        if (prev >= trace.length - 1) { 
          setIsPlaying(false); 
          return prev; 
        }
        return after(prev);
      });
    }, 1000 / speed);
    return () => clearInterval(interval);
  }, [isPlaying, speed, trace.length, skip]); // eslint-disable-line react-hooks/exhaustive-deps
  
  const next = () => setCurrentStep(s => Math.max(0, Math.min(after(s), trace.length - 1)));
  const prev = () => setCurrentStep(s => Math.max(before(s), 0));
  const reset = () => { setCurrentStep(0); setIsPlaying(false); };
  const goToStep = (n: number) => setCurrentStep(Math.max(0, Math.min(n, trace.length - 1)));
  const togglePlay = () => setIsPlaying(p => !p);
  
  const currentEvent = trace[currentStep] || null;
  
  return { 
    currentStep, 
    currentEvent, 
    isPlaying, 
    speed, 
    totalSteps: trace.length,
    next, 
    prev, 
    reset, 
    goToStep, 
    togglePlay, 
    setSpeed, 
    setIsPlaying 
  };
}

