'use client';

import { Languages } from 'lucide-react';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { Button } from './button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from './dropdown-menu';
import { LanguageOptions } from './language-options';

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
        <LanguageOptions value={locale} onChange={setLocale} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
