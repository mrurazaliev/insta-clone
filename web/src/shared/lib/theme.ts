export const themes = ['light', 'dark', 'device'] as const;
export type Theme = (typeof themes)[number];

// anything else in the cookie means "as on the device"
export function parseTheme(value: string | undefined): Theme {
  return themes.find((theme) => theme === value) ?? 'device';
}
