import { Suspense } from 'react';
import { ChatsScreen } from '@/features/chats/list/chats-screen';

export default function MessagesPage() {
  return (
    // the address is read in the browser, so the page is ready beforehand and opens without internet too
    <Suspense>
      <ChatsScreen />
    </Suspense>
  );
}
