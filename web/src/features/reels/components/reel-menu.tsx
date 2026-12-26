'use client';

import { Ellipsis } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import type { Post } from '@/features/posts/api';
import { useOpenPostWindow } from '@/features/posts/components/post-windows';
import { useCopyLink } from '@/features/posts/use-copy-link';
import { AboutAccount } from '@/features/profile/components/about-account';
import { ReportWindow } from '@/features/reports/report-window';
import { useBetweenFeatures } from '@/shared/lib/between-features';
import { useT } from '@/shared/lib/i18n/use-t';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { Button } from '@/shared/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu';

const row = 'min-h-12 px-4 text-base';

// «…» of a Reel: a menu at its button. What a row opens comes after the menu has closed,
// so that the focus returns to the button from there too.
export function ReelMenu({ post }: { post: Post }) {
  const t = useT();
  const openPostWindow = useOpenPostWindow();
  const { sendPost } = useBetweenFeatures();
  const button = useRef<HTMLButtonElement>(null);
  const next = useRef<() => void>(undefined);
  const [opened, setOpened] = useState<'report' | 'about'>();
  const { enter, leave } = useBackGuard(() => {
    setOpened(undefined);
    return true;
  });

  const open = (what: 'report' | 'about') => {
    enter();
    setOpened(what);
  };
  const close = () => {
    setOpened(undefined);
    void leave();
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button ref={button} variant="ghost" size="icon" aria-label={t('post.options')} title={t('post.options')}>
            <Ellipsis aria-hidden className="size-6" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="top"
          align="start"
          collisionPadding={12}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            button.current?.focus();
            next.current?.();
            next.current = undefined;
          }}
          className="w-72 animate-in rounded-2xl fade-in zoom-in-95 motion-reduce:animate-none"
        >
          {post.own ? (
            <>
              <DropdownMenuItem onSelect={() => (next.current = () => openPostWindow(post, 'delete'))} className={`${row} text-danger`}>
                {t('action.delete')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => (next.current = () => openPostWindow(post, 'edit'))} className={row}>
                {t('post.edit')}
              </DropdownMenuItem>
            </>
          ) : (
            <DropdownMenuItem onSelect={() => (next.current = () => open('report'))} className={`${row} text-danger`}>
              {t('report.title')}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild className={row}>
            <Link href={`/p/${post.id}`} prefetch={false}>
              {t('post.goTo')}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => (next.current = () => sendPost(post.id))} className={row}>
            {t('reel.share')}
          </DropdownMenuItem>
          <CopyLink postId={post.id} />
          <DropdownMenuItem onSelect={() => (next.current = () => open('about'))} className={row}>
            {t('about.title')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {opened === 'report' && <ReportWindow postId={post.id} onClose={close} />}
      {opened === 'about' && <AboutAccount username={post.author} onClose={close} />}
    </>
  );
}

// The menu stays open and says what has happened.
function CopyLink({ postId }: { postId: string }) {
  const t = useT();
  const { copied, copy } = useCopyLink(postId);

  return (
    <>
      <DropdownMenuItem
        onSelect={(event) => {
          event.preventDefault();
          void copy();
        }}
        className={row}
      >
        {t('post.copyLink')}
      </DropdownMenuItem>
      <p role="status" className="px-4 pb-2 text-sm text-muted-foreground empty:hidden">
        {copied && t('post.linkCopied')}
      </p>
      {copied === false && (
        <p role="alert" className="px-4 pb-2 text-sm text-danger">
          {t('post.linkNotCopied')}
        </p>
      )}
    </>
  );
}
