import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

export default function useCountUp(value: number | string | null | undefined, duration = 500) {
  const reducedMotion = useReducedMotion();
  const target = Number(value) || 0;
  const [displayValue, setDisplayValue] = useState(0);
  const currentValueRef = useRef(0);

  useEffect(() => {
    if (reducedMotion) {
      currentValueRef.current = target;
      setDisplayValue(target);
      return undefined;
    }

    const start = currentValueRef.current;
    const distance = target - start;
    if (!distance) return undefined;

    const startedAt = performance.now();
    let frame: number;
    const tick = (now: number) => {
      const progress = Math.min((now - startedAt) / duration, 1);
      const eased = 1 - ((1 - progress) ** 3);
      const nextValue = Math.round(start + distance * eased);
      currentValueRef.current = nextValue;
      setDisplayValue(nextValue);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [duration, reducedMotion, target]);

  return displayValue;
}
