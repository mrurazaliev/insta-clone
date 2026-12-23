'use client';

import { SunMoon } from 'lucide-react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useTheme } from '@/shared/lib/use-theme';
import { Button } from './button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from './dropdown-menu';
import { ThemeOptions } from './theme-options';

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
        <ThemeOptions value={theme} onChange={setTheme} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
