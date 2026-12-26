'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import type { HighlightStory } from '../api';

export function FolderGrid({ stories, onOpen }: { stories: HighlightStory[]; onOpen: (n: number) => void }) {
  const t = useT();

  return (
    <ul className="grid grid-cols-3 gap-1">
      {stories.map((story, n) => (
        <li key={story.id}>
          <button type="button" onClick={() => onOpen(n)} className="relative block aspect-9/16 w-full overflow-hidden bg-muted">
            {story.picture && (
              // eslint-disable-next-line @next/next/no-img-element -- a private link that changes
              <img src={story.picture} alt="" className="size-full object-cover" />
            )}
            <span className="sr-only">{t(story.kind === 'video' ? 'highlights.video' : story.kind === 'post' ? 'highlights.post' : 'highlights.photo')}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
