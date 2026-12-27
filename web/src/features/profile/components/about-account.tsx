'use client';

import type { Locale } from '@/shared/lib/i18n';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { Avatar } from '@/shared/ui/avatar';
import { Dialog } from '@/shared/ui/dialog';
import { LoadState } from '@/shared/ui/load-state';
import { useGetAboutQuery } from '../about-api';

// Since when somebody is on the site.
export function AboutAccount({ username, onClose }: { username: string; onClose: () => void }) {
  const t = useT();
  const [locale] = useLocale();
  const about = useGetAboutQuery(username);

  return (
    <Dialog title={t('about.title')} onClose={onClose} small>
      <LoadState request={about}>
        {({ avatar, joined }) => (
          <div className="flex flex-col items-center gap-2 p-6 text-center">
            <Avatar username={username} link={avatar} className="size-20" />
            <p className="font-semibold wrap-anywhere">{username}</p>
            <p className="text-sm text-muted-foreground">{t('about.joined', { month: monthOf(joined, locale) })}</p>
          </div>
        )}
      </LoadState>
    </Dialog>
  );
}

// «декабря 2026»: beside a day the month has the form that stands after «с»
function monthOf(joined: string, locale: Locale) {
  const parts = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }).formatToParts(new Date(`${joined}-01`));
  return `${parts.find(({ type }) => type === 'month')!.value} ${joined.slice(0, 4)}`;
}
