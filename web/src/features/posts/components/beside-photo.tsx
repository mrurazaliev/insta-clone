import { Avatar } from '@/shared/ui/avatar';

type Props = { photo: React.ReactNode; username: string; avatar: string | null; children: React.ReactNode };

// The words about a post are written beside its photo, under the name of the author; on a phone the photo is above.
export function BesidePhoto({ photo, username, avatar, children }: Props) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
      <div className="mx-auto w-48 shrink-0 pt-4 md:w-1/2 md:self-center md:p-4">{photo}</div>
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:overflow-y-auto">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Avatar username={username} link={avatar} className="size-8" />
          <span className="truncate">{username}</span>
        </p>
        {children}
      </div>
    </div>
  );
}
