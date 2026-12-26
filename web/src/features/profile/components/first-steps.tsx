'use client';

import { Camera, CircleUserRound, SquarePen } from 'lucide-react';
import { useId } from 'react';
import { useOpenCreateWindow } from '@/features/posts/create/create-window';
import { useT } from '@/shared/lib/i18n/use-t';
import type { Profile } from '../api';

// What brings a new profile to life. A step that is done disappears.
export function FirstSteps({ profile: { name, bio, avatar }, onEdit }: { profile: Profile; onEdit: () => void }) {
  const t = useT();
  const titleId = useId();
  const openCreateWindow = useOpenCreateWindow();
  const steps = [
    { label: t('steps.photo'), Icon: Camera, done: false, start: openCreateWindow },
    { label: t('steps.profile'), Icon: SquarePen, done: !!name && !!bio, start: onEdit },
    { label: t('steps.avatar'), Icon: CircleUserRound, done: !!avatar, start: onEdit },
  ];

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 px-4 pt-8">
      <h2 id={titleId} className="font-semibold">{t('steps.title')}</h2>
      <ul className="grid gap-3 sm:auto-cols-fr sm:grid-flow-col">
        {steps
          .filter(({ done }) => !done)
          .map(({ label, Icon, start }) => (
            <li key={label}>
              <button
                type="button"
                onClick={start}
                className="flex w-full items-center gap-4 rounded-lg border p-4 text-left font-semibold outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:h-full sm:flex-col sm:justify-center sm:py-8 sm:text-center"
              >
                <Icon aria-hidden className="size-8 shrink-0" strokeWidth={1.5} />
                {label}
              </button>
            </li>
          ))}
      </ul>
    </section>
  );
}
