'use client';

import { useMoreMenu } from '@/shared/layout/use-more-menu';
import { locales } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { themes } from '@/shared/lib/theme';
import { WakingMessage } from '@/shared/ui/waking-message';

// The language and the theme. A choice works at once and is saved in the account, as in the menu «More».
export function LookSettings() {
  const t = useT();
  const { problem, waking, locale, chooseLocale, theme, chooseTheme } = useMoreMenu();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6">
      <h1 className="text-xl font-semibold">{t('settings.look')}</h1>
      <Choice name={t('language.label')} options={locales} labelOf={(one) => t(`language.${one}`)} value={locale} onChange={chooseLocale} />
      <Choice name={t('theme.label')} options={themes} labelOf={(one) => t(`theme.${one}`)} value={theme} onChange={chooseTheme} />
      {waking && <WakingMessage className="text-sm" />}
      {problem && (
        <p role="alert" className="text-sm text-danger">
          {t(problem)}
        </p>
      )}
    </div>
  );
}

type ChoiceProps<T> = { name: string; options: readonly T[]; labelOf: (option: T) => string; value: T; onChange: (option: T) => void };

function Choice<T extends string>({ name, options, labelOf, value, onChange }: ChoiceProps<T>) {
  return (
    <fieldset>
      <legend className="pb-2 font-semibold">{name}</legend>
      <div className="flex flex-col divide-y rounded-2xl border">
        {options.map((option) => (
          <label key={option} className="flex cursor-pointer items-center justify-between gap-4 p-4">
            {labelOf(option)}
            <input
              type="radio"
              name={name}
              checked={option === value}
              onChange={() => onChange(option)}
              className="size-5 accent-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
