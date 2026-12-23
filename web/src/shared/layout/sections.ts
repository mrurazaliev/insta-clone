import { CircleUserRound, Clapperboard, Compass, Heart, House, Search, Send, type LucideIcon } from 'lucide-react';
import type { TextKey } from '@/shared/lib/i18n';

export type SectionId = 'home' | 'search' | 'explore' | 'reels' | 'messages' | 'notifications' | 'profile';

type Section = { id: SectionId; href: string; label: TextKey; icon: LucideIcon };

// Both menus read this list, so they cannot differ.
export const sections: Section[] = [
  { id: 'home', href: '/', label: 'nav.home', icon: House },
  { id: 'search', href: '/search', label: 'nav.search', icon: Search },
  { id: 'explore', href: '/explore', label: 'nav.explore', icon: Compass },
  { id: 'reels', href: '/reels', label: 'nav.reels', icon: Clapperboard },
  { id: 'messages', href: '/messages', label: 'nav.messages', icon: Send },
  { id: 'notifications', href: '/notifications', label: 'nav.notifications', icon: Heart },
  { id: 'profile', href: '/profile', label: 'nav.profile', icon: CircleUserRound },
];
