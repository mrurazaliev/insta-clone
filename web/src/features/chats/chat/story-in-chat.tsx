'use client';

import { useBetweenFeatures } from '@/shared/lib/between-features';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import type { Message } from '../api';

// A Story in a message. Its picture is not shown: whoever sees it must be counted as a viewer (009-AC66).
export function StoryInChat({ message: { id, kind, story } }: { message: Message }) {
  const t = useT();
  const { openStory } = useBetweenFeatures();

  return (
    <>
      <span className="px-1 text-xs text-muted-foreground">{t(kind === 'mention' ? 'chat.mention' : 'chat.aboutStory')}</span>
      {story ? (
        <Button variant="ghost" onClick={() => openStory(id, story.author)} className="h-auto border max-w-full rounded-2xl py-2 whitespace-normal wrap-anywhere">
          {t('chat.storyOf', { username: story.author })}
        </Button>
      ) : (
        <p className="rounded-2xl bg-muted px-3 py-2 text-muted-foreground">{t('story.unavailable')}</p>
      )}
    </>
  );
}
