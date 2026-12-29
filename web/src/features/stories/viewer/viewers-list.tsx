'use client';

import { Heart } from 'lucide-react';
import { useEffect, useEffectEvent, useMemo } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Avatar } from '@/shared/ui/avatar';
import { useGetViewersInfiniteQuery, type Story } from '../api';
import { Panel, PanelList } from './panel';

type Props = {
  story: Pick<Story, 'id' | 'views'>;
  // the list knows a newer number than the Story
  onCount?: (views: number) => void;
  onClose: () => void;
};

// Who has seen one's own Story, the last one first, with a heart at those who like it.
export function ViewersList({ story, onCount, onClose }: Props) {
  const t = useT();
  const request = useGetViewersInfiniteQuery(story.id);
  const { data } = request;
  const viewers = useMemo(() => data?.pages.flatMap((part) => part.viewers) ?? [], [data]);
  const { views, likes } = data?.pages.at(-1) ?? {};

  const tellCount = useEffectEvent((count: number) => onCount?.(count));
  useEffect(() => {
    if (views !== undefined) tellCount(views);
  }, [views]);

  return (
    <Panel title={t('story.seen', { n: views ?? story.views ?? 0 })} onClose={onClose}>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {viewers.length > 0 && <p className="px-4 pt-4 text-sm text-muted-foreground">{t('story.likes', { n: likes })}</p>}
        <PanelList request={request} items={viewers} empty={t('story.noViews')}>
          {({ username, avatar, liked }) => (
            <li key={username} className="flex h-12 items-center gap-2 px-4 text-sm">
              <Avatar username={username} link={avatar} letter className="size-8 font-semibold" />
              <span className="min-w-0 flex-1 truncate font-semibold">{username}</span>
              {liked && <Heart role="img" aria-label={t('story.like')} className="size-4 shrink-0 fill-danger text-danger" />}
            </li>
          )}
        </PanelList>
      </div>
    </Panel>
  );
}
