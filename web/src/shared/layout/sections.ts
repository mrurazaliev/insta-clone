import { CircleUserRound, Clapperboard, Heart, House, Search, Send, type LucideIcon } from 'lucide-react';
import type { TextKey } from '@/shared/lib/i18n';

export type SectionId = 'home' | 'search' | 'reels' | 'messages' | 'notifications' | 'profile';

type Section = { id: SectionId; href: string; label: TextKey; icon: LucideIcon; emptyHref?: string };

// `emptyHref` is where the button of an empty section leads (section-screen.tsx).
// Both menus read this list, so they cannot differ.
export const sections: Section[] = [
  { id: 'home', href: '/', label: 'nav.home', icon: House },
  { id: 'reels', href: '/reels', label: 'nav.reels', icon: Clapperboard, emptyHref: '/search' },
  { id: 'messages', href: '/messages', label: 'nav.messages', icon: Send, emptyHref: '/search' },
  { id: 'search', href: '/search', label: 'nav.search', icon: Search },
  { id: 'notifications', href: '/notifications', label: 'nav.notifications', icon: Heart, emptyHref: '/search' },
  { id: 'profile', href: '/profile', label: 'nav.profile', icon: CircleUserRound, emptyHref: '/search' },
];
