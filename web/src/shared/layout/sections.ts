import type { ComponentType } from 'react';
import type { TextKey } from '@/shared/lib/i18n';
import { HeartIcon, HomeIcon, MessagesIcon, ReelsIcon, SearchIcon, type MenuIconProps } from '@/shared/ui/menu-icons';

export type SectionId = 'home' | 'search' | 'reels' | 'messages' | 'notifications' | 'profile';

// the icon of the profile is the photo of the person
type Section = { id: SectionId; href: string; label: TextKey; icon?: ComponentType<MenuIconProps> };

// The pages for those who are not logged in.
export const guestPaths = ['/login', '/register'];
// The pages for everybody, logged in or not (043).
export const openPaths = ['/reset', '/reset/new'];

// Both menus read this list, so they cannot differ.
export const sections: Section[] = [
  { id: 'home', href: '/', label: 'nav.home', icon: HomeIcon },
  { id: 'reels', href: '/reels', label: 'nav.reels', icon: ReelsIcon },
  { id: 'messages', href: '/messages', label: 'nav.messages', icon: MessagesIcon },
  { id: 'search', href: '/search', label: 'nav.search', icon: SearchIcon },
  { id: 'notifications', href: '/notifications', label: 'nav.notifications', icon: HeartIcon },
  { id: 'profile', href: '/profile', label: 'nav.profile' },
];
