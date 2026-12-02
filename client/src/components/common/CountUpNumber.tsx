import { useEffect, useRef, useState } from 'react';

interface CountUpNumberProps {
  value: string;
  suffix?: string;
}

export function CountUpNumber({ value, suffix = '' }: CountUpNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const numericTarget = Number(String(value).replace(/[^0-9.]/g, '')) || 0;
  const hasDecimal = String(value).includes('.');
  const [display, setDisplay] = useState<string>(value);

  useEffect(() => {
    const el = ref.current;
    if (!el || numericTarget === 0) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(value);
      return;
    }

    let frameId = 0;
    let started = false;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || started) return;
        started = true;
        observer.disconnect();

        const duration = 900;
        const start = performance.now();

        const tick = (now: number) => {
          const progress = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - progress, 3);
          const current = numericTarget * eased;
          if (hasDecimal) {
            setDisplay(current.toFixed(1));
          } else {
            setDisplay(Math.round(current).toLocaleString('en-US'));
          }
          if (progress < 1) {
            frameId = requestAnimationFrame(tick);
          } else {
            setDisplay(value);
          }
        };

        frameId = requestAnimationFrame(tick);
      },
      { threshold: 0.3 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (frameId) cancelAnimationFrame(frameId);
    };
  }, [hasDecimal, numericTarget, value]);

  return (
    <span ref={ref} className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}
