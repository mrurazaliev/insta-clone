'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { ChatList } from './chat-list';

// The section «Messages».
export function ChatsScreen() {
  const t = useT();

  return (
    <div className="mx-auto max-w-xl py-4">
      <h1 className="px-4 py-2 text-xl font-semibold">{t('nav.messages')}</h1>
      <ChatList />
    </div>
  );
}
