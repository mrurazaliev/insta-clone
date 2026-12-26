import { useState } from 'react';

// Whether the person has stopped a video. One that leaves the screen plays again when it comes back.
export function usePaused(onScreen: boolean) {
  const [paused, setPaused] = useState(false);
  if (!onScreen && paused) setPaused(false);
  return [paused, setPaused] as const;
}
