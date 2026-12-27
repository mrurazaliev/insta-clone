'use client';

import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { CommentedList } from './commented-list';
import { LikedGrid } from './liked-grid';

type Tab = 'likes' | 'comments';

// Likes and comments of this person, in two tabs, the newest first.
export function ActivityScreen() {
  const t = useT();
  const [tab, setTab] = useState<Tab>('likes');

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="px-4 py-4 text-xl font-semibold">{t('activity.title')}</h1>
      <div className="flex border-b">
        {(['likes', 'comments'] as const).map((name) => (
          <button
            key={name}
            type="button"
            aria-current={tab === name ? 'page' : undefined}
            onClick={() => setTab(name)}
            className={cn(
              '-mb-px min-h-11 flex-1 border-b-2 border-transparent py-3 text-sm font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
              tab === name && 'border-foreground text-foreground',
            )}
          >
            {t(`activity.${name}`)}
          </button>
        ))}
      </div>
      {tab === 'likes' ? <LikedGrid /> : <CommentedList />}
    </div>
  );
}
