'use client';

import Link from 'next/link';
import { PhotoGrid } from '@/features/profile/components/photo-grid';
import { useSearchPeopleQuery, type Person } from '@/shared/api/search-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { Avatar } from '@/shared/ui/avatar';
import { LoadState } from '@/shared/ui/load-state';
import { useSearchPostsInfiniteQuery } from '../api';

// People with this text in the name, and under them posts and Reels with it in the caption.
export function Found({ text }: { text: string }) {
  const t = useT();
  // `currentData` is the answer to this very text, never to an earlier one (007-AC4)
  const search = useSearchPeopleQuery(text);
  const people = search.currentData;
  const posts = useSearchPostsInfiniteQuery(text);
  const grid = { ...posts, data: posts.currentData };
  const nothing = people?.people.length === 0 && grid.data?.pages[0]?.posts.length === 0;

  return (
    <>
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4">
        <LoadState request={{ ...search, data: people }}>{(found) => <People people={found.people} />}</LoadState>
        <p role="status" className="text-center text-sm text-muted-foreground empty:hidden">
          {nothing && t('search.nothing')}
          {people?.more && t('search.more', { n: people.people.length })}
        </p>
      </div>
      {/* one spinner for both: the posts wait until it is known who was found */}
      {(people || (search.isError && !search.isFetching)) && <PhotoGrid grid={grid} empty={null} />}
    </>
  );
}

const People = ({ people }: { people: Person[] }) => (
  <ul className="flex flex-col">
    {people.map(({ username, name, avatar }) => (
      <li key={username}>
        <Link href={`/${username}`} prefetch={false} className="flex items-center gap-3 rounded-lg p-2 hover:bg-muted">
          <Avatar username={username} link={avatar} className="size-11" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold">{username}</span>
            {name && <span className="truncate text-sm text-muted-foreground">{name}</span>}
          </span>
        </Link>
      </li>
    ))}
  </ul>
);
