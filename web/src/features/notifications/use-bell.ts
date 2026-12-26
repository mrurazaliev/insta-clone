import { useEffect, useEffectEvent } from 'react';

// The link of the menu, pressed while the section is already open. Next.js cannot put the panel above the page with
// the same address and would load the whole site again, so the link does nothing but `onPress`.
export function useBell(onPress?: () => void) {
  const onClick = useEffectEvent((event: MouseEvent) => {
    const isPlain = event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey;
    if (!isPlain || !(event.target as Element).closest('a[href="/notifications"]')) return;
    event.preventDefault();
    onPress?.();
  });

  useEffect(() => {
    const listen = (event: MouseEvent) => onClick(event);
    // before the link itself hears it
    document.addEventListener('click', listen, true);
    return () => document.removeEventListener('click', listen, true);
  }, []);
}
