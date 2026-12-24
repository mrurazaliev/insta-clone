'use client';

import { locales, type Locale } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { DropdownMenuRadioGroup, DropdownMenuRadioItem } from './dropdown-menu';

type Props = { value: Locale; onChange: (next: Locale) => void; keepOpen?: boolean };

export function LanguageOptions({ value, onChange, keepOpen }: Props) {
  const t = useT();

  return (
    <DropdownMenuRadioGroup value={value} onValueChange={(next) => onChange(next as Locale)}>
      {locales.map((item) => (
        <DropdownMenuRadioItem key={item} value={item} onSelect={(event) => keepOpen && event.preventDefault()}>
          {t(`language.${item}`)}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}
