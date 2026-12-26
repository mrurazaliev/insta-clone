import { useEffect, useRef, useState } from 'react';

// The number of the furthest item of a list that the person has seen, -1 before the first one.
// It decides which photos to load and when to ask for the next part (plan 005, D10).
export function useFurthestSeen<T extends HTMLElement>(items: unknown[]) {
  const list = useRef<T>(null);
  const [furthest, setFurthest] = useState(-1);

  useEffect(() => {
    const elements = [...(list.current?.children ?? [])];
    const observer = new IntersectionObserver((entries) => {
      const seen = entries.filter((entry) => entry.isIntersecting).map((entry) => elements.indexOf(entry.target));
      setFurthest((last) => Math.max(last, ...seen));
    });

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [items]);

  return { list, furthest };
}
