// The seven sections in the order of the menu (spec 001, "Sections and texts").
export const sections = [
  { path: '/', en: 'Home', ru: 'Главная' },
  { path: '/reels', en: 'Reels', ru: 'Reels' },
  { path: '/messages', en: 'Messages', ru: 'Сообщения' },
  { path: '/search', en: 'Search', ru: 'Поиск' },
  { path: '/explore', en: 'Explore', ru: 'Интересное' },
  { path: '/notifications', en: 'Notifications', ru: 'Уведомления' },
  { path: '/profile', en: 'Profile', ru: 'Профиль' },
] as const;
