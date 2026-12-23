'use client';

import { SunMoon } from 'lucide-react';
import { useT } from '@/shared/lib/i18n/use-t';
import { themes, type Theme } from '@/shared/lib/theme';
import { useTheme } from '@/shared/lib/use-theme';
import { Button } from './button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from './dropdown-menu';

export function ThemeSwitcher() {
  const t = useT();
  const [theme, setTheme] = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t('theme.label')} title={t('theme.label')}>
          <SunMoon aria-hidden className="size-6" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as Theme)}>
          {themes.map((item) => (
            <DropdownMenuRadioItem key={item} value={item}>
              {t(`theme.${item}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
