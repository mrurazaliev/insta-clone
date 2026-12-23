'use client';

import { Languages } from 'lucide-react';
import { locales, type Locale } from '@/shared/lib/i18n';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { Button } from './button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from './dropdown-menu';

export function LanguageSwitcher() {
  const t = useT();
  const [locale, setLocale] = useLocale();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t('language.label')} title={t('language.label')}>
          <Languages aria-hidden className="size-6" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuRadioGroup value={locale} onValueChange={(value) => setLocale(value as Locale)}>
          {locales.map((item) => (
            <DropdownMenuRadioItem key={item} value={item}>
              {t(`language.${item}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
