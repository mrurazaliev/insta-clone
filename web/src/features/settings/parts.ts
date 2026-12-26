import { CircleStar, CircleUserRound, Lock, Palette, type LucideIcon } from 'lucide-react';
import type { TextKey } from '@/shared/lib/i18n';

type Part = { href: string; label: TextKey; Icon: LucideIcon };

// What can be set, in the order of the list.
export const groups: { label: TextKey; parts: Part[] }[] = [
  { label: 'settings.use', parts: [{ href: '/settings/profile', label: 'profile.edit', Icon: CircleUserRound }] },
  {
    label: 'settings.who',
    parts: [
      { href: '/settings/privacy', label: 'settings.privacy', Icon: Lock },
      { href: '/settings/close-friends', label: 'instant.close', Icon: CircleStar },
    ],
  },
  { label: 'settings.site', parts: [{ href: '/settings/look', label: 'settings.look', Icon: Palette }] },
];
