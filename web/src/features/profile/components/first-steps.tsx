'use client';

import { Camera, ChevronRight, CircleUserRound, SquarePen } from 'lucide-react';
import Link from 'next/link';
import { useId, useRef } from 'react';
import { useOpenCreateWindow } from '@/features/posts/create/create-window';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button, buttonVariants } from '@/shared/ui/button';
import type { Profile } from '../api';

// What brings a new profile to life. A step that is done disappears.
export function FirstSteps({ profile: { name, bio, avatar } }: { profile: Profile }) {
  const t = useT();
  const titleId = useId();
  const row = useRef<HTMLUListElement>(null);
  const openCreateWindow = useOpenCreateWindow();

  // from the end of the row it goes back to the beginning
  const turn = () => {
    const { scrollLeft, clientWidth, scrollWidth } = row.current!;
    const isEnd = scrollLeft + clientWidth >= scrollWidth - 1;
    row.current!.scrollTo({ left: isEnd ? 0 : scrollLeft + clientWidth * 0.8, behavior: 'smooth' });
  };

  const steps = [
    {
      label: t('steps.photo'),
      hint: t('steps.photoHint'),
      Icon: Camera,
      done: false,
      action: <Button className="h-11 md:h-9" onClick={openCreateWindow}>{t('steps.photoAction')}</Button>,
    },
    { label: t('steps.profile'), hint: t('steps.profileHint'), Icon: SquarePen, done: !!name && !!bio, action: <ToForm label={t('profile.edit')} /> },
    { label: t('steps.avatar'), hint: t('steps.avatarHint'), Icon: CircleUserRound, done: !!avatar, action: <ToForm label={t('steps.avatarAction')} /> },
  ];

  return (
    <section aria-labelledby={titleId} className="@container relative flex flex-col gap-3 px-4 pt-4">
      <h2 id={titleId} className="font-semibold">
        {t('steps.title')}
      </h2>
      <ul ref={row} className="flex snap-x gap-3 overflow-x-auto pb-2">
        {steps
          .filter(({ done }) => !done)
          .map(({ label, hint, Icon, action }) => (
            <li key={label} className="flex w-64 shrink-0 snap-start flex-col items-center gap-3 rounded-lg border p-4 text-center @3xl:w-auto @3xl:flex-1">
              <span className="flex size-14 items-center justify-center rounded-full border-2 border-foreground">
                <Icon aria-hidden className="size-7" strokeWidth={1.5} />
              </span>
              <h3 className="font-semibold">{label}</h3>
              <p className="flex-1 text-sm text-muted-foreground">{hint}</p>
              {action}
            </li>
          ))}
      </ul>
      {/* the keyboard goes through the cards anyway */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={turn}
        className="absolute top-1/2 right-2 flex size-11 items-center justify-center rounded-full border bg-background shadow-md md:size-8 @3xl:hidden"
      >
        <ChevronRight className="size-5" />
      </button>
    </section>
  );
}

const ToForm = ({ label }: { label: string }) => (
  <Link href="/settings/profile" className={buttonVariants({ className: 'h-11 md:h-9' })}>
    {label}
  </Link>
);
