import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** Moves the page to the top when the route changes on the client. */
export function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, search]);

  return null;
}
