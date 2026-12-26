// The sections in the order of the menu (spec 001, "Sections and texts"; since 032 Explore stands in Search).
export const sections = [
  { path: '/', en: 'Home', ru: 'Главная' },
  { path: '/reels', en: 'Reels', ru: 'Reels' },
  { path: '/messages', en: 'Messages', ru: 'Сообщения' },
  { path: '/search', en: 'Search', ru: 'Поиск' },
  { path: '/notifications', en: 'Notifications', ru: 'Уведомления' },
  { path: '/profile', en: 'Profile', ru: 'Профиль' },
] as const;
