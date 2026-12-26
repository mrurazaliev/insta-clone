import Link from 'next/link';
import { cn } from '@/shared/lib/utils';
import { Avatar } from '@/shared/ui/avatar';
import type { Peer } from '../api';

type Props = {
  person: Peer;
  // in the small window: only the avatar and the name
  small?: boolean;
};

// Whom the chat is with, in its header. It opens the profile.
export function ChatPerson({ person: { username, name, avatar }, small }: Props) {
  const Heading = small ? 'h2' : 'h1';

  return (
    <Link
      href={`/${username}`}
      className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Avatar username={username} link={avatar} className={small ? 'size-8' : 'size-11'} />
      <span className="flex min-w-0 flex-col">
        <Heading className={cn('truncate font-semibold', small && 'text-sm')}>{name || username}</Heading>
        {name && !small && <span className="truncate text-sm text-muted-foreground">{username}</span>}
      </span>
    </Link>
  );
}
