'use client';

import Link from 'next/link';
import { useId } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { useSaveCloseFriendMutation } from '../api';

type Props = { username: string; name: string; avatar: string | null; close: boolean };

// A follower and the button that puts them among close friends or takes them out.
export function CloseFriendRow({ username, name, avatar, close }: Props) {
  const t = useT();
  const id = useId();
  const [save, { error, isLoading }] = useSaveCloseFriendMutation();

  return (
    <li className="flex flex-col gap-1 rounded-lg p-2">
      <div className="flex items-center gap-3">
        <Avatar username={username} link={avatar} className="size-11" />
        <span className="flex min-w-0 flex-1 flex-col">
          <Link id={id} href={`/${username}`} prefetch={false} className="flex min-h-11 items-center font-semibold hover:underline md:min-h-0">
            <span className="truncate">{username}</span>
          </Link>
          {name && <span className="truncate text-sm text-muted-foreground">{name}</span>}
        </span>
        <Button
          variant={close ? 'ghost' : 'default'}
          className={cn('h-11 md:h-9', close && 'bg-muted')}
          disabled={isLoading}
          aria-describedby={id}
          onClick={() => void save({ username, close: !close })}
        >
          {t(close ? 'instant.takeOut' : 'instant.add')}
        </Button>
      </div>
      <ChangeError error={error} failed="error.save" gone="instant.notFollower" />
    </li>
  );
}
