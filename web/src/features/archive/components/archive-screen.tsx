'use client';

import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { PostsGrid } from './posts-grid';
import { PostView } from './post-view';
import { ReelsGrid } from './reels-grid';
import { StoriesGrid } from './stories-grid';
import { StoryView } from './story-view';

type Tab = 'stories' | 'posts' | 'reels';
type Opened = { tab: Tab; id: string };

export function ArchiveScreen() {
  const t = useT();
  const [tab, setTab] = useState<Tab>('stories');
  const [opened, setOpened] = useState<Opened>();

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="px-4 py-4 text-xl font-semibold">{t('archive.title')}</h1>
      <div className="flex border-b">
        {(['stories', 'posts', 'reels'] as const).map((name) => (
          <button
            key={name}
            type="button"
            aria-current={tab === name ? 'page' : undefined}
            onClick={() => setTab(name)}
            className={cn(
              '-mb-px flex-1 border-b-2 border-transparent py-3 text-sm font-semibold text-muted-foreground hover:text-foreground',
              tab === name && 'border-foreground text-foreground',
            )}
          >
            {t(`archive.${name}`)}
          </button>
        ))}
      </div>
      {tab === 'stories' && <StoriesGrid onOpen={(id) => setOpened({ tab, id })} />}
      {tab === 'posts' && <PostsGrid onOpen={(id) => setOpened({ tab, id })} />}
      {tab === 'reels' && <ReelsGrid onOpen={(id) => setOpened({ tab, id })} />}
      {opened?.tab === 'stories' && <StoryView id={opened.id} onClose={() => setOpened(undefined)} />}
      {opened && opened.tab !== 'stories' && <PostView id={opened.id} kind={opened.tab} onClose={() => setOpened(undefined)} />}
    </div>
  );
}
