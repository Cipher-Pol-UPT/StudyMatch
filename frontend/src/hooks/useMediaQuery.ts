import { useEffect, useState } from 'react';

// whether a media query matches, like a phone's width, and again whenever that changes
export function useMediaQuery(media: string) {
  const [matches, setMatches] = useState(() => !!window.matchMedia?.(media).matches);
  useEffect(() => {
    const query = window.matchMedia?.(media);
    if (!query) return undefined;
    const change = () => setMatches(query.matches);
    change();
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, [media]);
  return matches;
}
