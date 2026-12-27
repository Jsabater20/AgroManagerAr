import { useEffect } from 'react';

/** Keeps dialogs inside the visible screen when a phone keyboard opens. */
export function useMobileViewport() {
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    const previousHeight = root.style.getPropertyValue('--app-viewport-height');
    const previousOffset = root.style.getPropertyValue('--app-viewport-top');
    let frame = 0;
    const measure = () => {
      root.style.setProperty('--app-viewport-height', `${Math.round(viewport?.height ?? window.innerHeight)}px`);
      root.style.setProperty('--app-viewport-top', `${Math.round(viewport?.offsetTop ?? 0)}px`);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('resize', schedule, { passive: true });
    viewport?.addEventListener('resize', schedule, { passive: true });
    viewport?.addEventListener('scroll', schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      viewport?.removeEventListener('resize', schedule);
      viewport?.removeEventListener('scroll', schedule);
      if (previousHeight) root.style.setProperty('--app-viewport-height', previousHeight); else root.style.removeProperty('--app-viewport-height');
      if (previousOffset) root.style.setProperty('--app-viewport-top', previousOffset); else root.style.removeProperty('--app-viewport-top');
    };
  }, []);
}
