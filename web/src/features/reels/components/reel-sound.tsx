'use client';

import { Volume2, VolumeX } from 'lucide-react';
import type { Post } from '@/features/posts/api';
import { useMuted } from '@/features/stories/viewer/use-sound';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';

// Turns the sound of all videos on and off, or says that this Reel has none.
export function ReelSound({ post }: { post: Post }) {
  const t = useT();
  const [muted, toggle] = useMuted();
  if (!post.video?.hasSound) return <span className="px-2 text-sm">{t('reel.noSound')}</span>;

  const label = t(muted ? 'story.unmute' : 'story.mute');
  const Icon = muted ? VolumeX : Volume2;
  return (
    <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={toggle}>
      <Icon aria-hidden className="size-6" />
    </Button>
  );
}
