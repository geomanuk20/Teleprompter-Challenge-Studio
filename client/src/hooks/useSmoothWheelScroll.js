import { useEffect, useRef } from 'react';

/**
 * Intercepts mouse wheel / trackpad scroll on a teleprompter container
 * and interpolates smoothly using requestAnimationFrame without fighting auto-scroll.
 */
export function useSmoothWheelScroll(containerRef, scrollPosRef, onProgressChange) {
  const targetRef = useRef(0);
  const wheelRafRef = useRef(null);
  const isAnimatingRef = useRef(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const animate = () => {
      const current = scrollPosRef.current;
      const diff = targetRef.current - current;

      if (Math.abs(diff) < 0.35) {
        scrollPosRef.current = targetRef.current;
        el.scrollTop = targetRef.current;
        isAnimatingRef.current = false;
        wheelRafRef.current = null;
        if (onProgressChange) {
          const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
          onProgressChange(Math.round((scrollPosRef.current / maxScroll) * 100));
        }
        return;
      }

      const next = current + diff * 0.16;
      scrollPosRef.current = next;
      el.scrollTop = next;
      if (onProgressChange) {
        const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
        onProgressChange(Math.round((next / maxScroll) * 100));
      }
      wheelRafRef.current = requestAnimationFrame(animate);
    };

    const onWheel = (e) => {
      e.preventDefault();
      const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 32; // line mode
      else if (e.deltaMode === 2) delta *= el.clientHeight; // page mode

      const base = isAnimatingRef.current ? targetRef.current : el.scrollTop;
      targetRef.current = Math.max(0, Math.min(maxScroll, base + delta));

      if (!isAnimatingRef.current) {
        scrollPosRef.current = el.scrollTop;
        isAnimatingRef.current = true;
        wheelRafRef.current = requestAnimationFrame(animate);
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      if (wheelRafRef.current) cancelAnimationFrame(wheelRafRef.current);
      isAnimatingRef.current = false;
    };
  }, [containerRef, scrollPosRef, onProgressChange]);
}
