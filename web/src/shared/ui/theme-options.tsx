'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { themes, type Theme } from '@/shared/lib/theme';
import { DropdownMenuRadioGroup, DropdownMenuRadioItem } from './dropdown-menu';

type Props = { value: Theme; onChange: (next: Theme) => void; keepOpen?: boolean };

export function ThemeOptions({ value, onChange, keepOpen }: Props) {
  const t = useT();

  return (
    <DropdownMenuRadioGroup value={value} onValueChange={(next) => onChange(next as Theme)}>
      {themes.map((item) => (
        <DropdownMenuRadioItem key={item} value={item} onSelect={(event) => keepOpen && event.preventDefault()}>
          {t(`theme.${item}`)}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}
