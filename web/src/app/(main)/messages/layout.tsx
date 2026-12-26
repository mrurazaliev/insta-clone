import { Suspense } from 'react';
import { ChatsScreen } from '@/features/chats/list/chats-screen';

export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  return (
    // the address is read in the browser, so the section is ready beforehand and opens without internet too
    <Suspense>
      <ChatsScreen>{children}</ChatsScreen>
    </Suspense>
  );
}
