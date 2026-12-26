import { useSyncExternalStore } from 'react';

// Videos are silent until the person turns the sound on. The choice lives as long as the tab is not reloaded (010-AC55).
let isMuted = true;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function toggle() {
  isMuted = !isMuted;
  for (const listener of listeners) listener();
}

export const useMuted = () => [useSyncExternalStore(subscribe, () => isMuted, () => true), toggle] as const;
