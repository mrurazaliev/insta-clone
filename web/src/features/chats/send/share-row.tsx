'use client';

import { ChevronLeft, ChevronRight, CirclePlus, Link2, Mail } from 'lucide-react';
import { useRef, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { shareLinks, type ShareApp } from '@/shared/lib/share-links';
import { postLink, useCopyLink } from '@/shared/lib/use-copy-link';
import { cn } from '@/shared/lib/utils';
import { FacebookIcon, ThreadsIcon, WhatsAppIcon, XIcon } from '@/shared/ui/share-icons';
import { TextField } from '@/shared/ui/text-field';

const icons: Record<ShareApp, React.ComponentType<{ className?: string }>> = {
  Facebook: FacebookIcon,
  WhatsApp: WhatsAppIcon,
  Email: Mail,
  Threads: ThreadsIcon,
  X: XIcon,
};

const item =
  'flex w-20 shrink-0 flex-col items-center gap-2 rounded-lg p-1 text-center text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&>span:first-child]:hover:bg-border';
const circle = 'flex size-14 items-center justify-center rounded-full bg-muted';

// The link of a post, one's own Story and other applications in one line that moves sideways.
export function ShareRow({ postId, onStory }: { postId: string; onStory: () => void }) {
  const t = useT();
  const { copied, copy } = useCopyLink(postId);
  const link = postLink(postId);
  const row = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState({ left: false, right: true });

  const look = ({ scrollLeft, scrollWidth, clientWidth }: HTMLElement) =>
    setHidden({ left: scrollLeft > 1, right: scrollLeft + clientWidth < scrollWidth - 1 });
  const move = (side: 1 | -1) => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.current?.scrollBy({ left: side * 240, behavior: calm ? 'auto' : 'smooth' });
  };

  return (
    <>
      <div className="relative">
        <div
          ref={row}
          onScroll={(event) => look(event.currentTarget)}
          // the browser leaves a button half seen when the Tab key comes to it; a click must not move it away
          onFocus={({ target }) => target.matches(':focus-visible') && target.scrollIntoView({ block: 'nearest', inline: 'center' })}
          className="flex overflow-x-auto px-2 [scrollbar-width:none]"
        >
          <button type="button" onClick={() => void copy()} className={item}>
            <span className={circle}>
              <Link2 aria-hidden className="size-6" />
            </span>
            {t('post.copyLink')}
          </button>
          <button type="button" onClick={onStory} className={item}>
            <span className={circle}>
              <CirclePlus aria-hidden className="size-6" />
            </span>
            {t('chat.addToStory')}
          </button>
          {(Object.entries(shareLinks(link)) as [ShareApp, string][]).map(([name, address]) => {
            const Icon = icons[name];
            return (
              // the other site does not learn which page was open; the mail needs no tab
              <a key={name} href={address} target={name === 'Email' ? undefined : '_blank'} rel="noopener noreferrer" className={item}>
                <span className={circle}>
                  <Icon aria-hidden className="size-6" />
                </span>
                {name}
              </a>
            );
          })}
        </div>
        {/* for a mouse: a finger and the Tab key move the line themselves */}
        {hidden.left && <Arrow side="left" onClick={() => move(-1)} />}
        {hidden.right && <Arrow side="right" onClick={() => move(1)} />}
      </div>
      {copied && (
        <p role="status" className="text-center text-sm">
          {t('post.linkCopied')}
        </p>
      )}
      {copied === false && (
        <div role="alert" className="flex flex-col gap-2 px-4 text-sm">
          <p className="text-danger">{t('post.linkNotCopied')}</p>
          <TextField label={t('share.link')} value={link} readOnly onFocus={(event) => event.target.select()} />
        </div>
      )}
    </>
  );
}

function Arrow({ side, onClick }: { side: 'left' | 'right'; onClick: () => void }) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-hidden
      tabIndex={-1}
      data-side={side}
      onClick={onClick}
      className={cn(
        'absolute top-4 flex size-8 items-center justify-center rounded-full bg-foreground text-background shadow-md max-md:hidden',
        side === 'left' ? 'left-2' : 'right-2',
      )}
    >
      <Icon className="size-5" />
    </button>
  );
}
