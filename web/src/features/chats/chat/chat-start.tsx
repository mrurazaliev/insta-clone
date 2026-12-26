import Link from 'next/link';
import { useT } from '@/shared/lib/i18n/use-t';
import { Avatar } from '@/shared/ui/avatar';
import { buttonVariants } from '@/shared/ui/button';
import type { Peer } from '../api';

// What stands above the first message.
export function ChatStart({ person: { username, name, avatar } }: { person: Peer }) {
  const t = useT();

  return (
    <div className="flex flex-col items-center gap-1 py-8 text-center">
      <Avatar username={username} link={avatar} className="mb-3 size-24" />
      <p className="max-w-full text-xl font-semibold wrap-anywhere">{name || username}</p>
      <p className="max-w-full text-sm wrap-anywhere text-muted-foreground">{[username, 'Insta Clone'].join(' · ')}</p>
      <Link href={`/${username}`} className={buttonVariants({ variant: 'ghost', className: 'mt-3 bg-muted' })}>
        {t('chat.profile')}
      </Link>
    </div>
  );
}
