import { ChatsScreen } from '@/features/chats/list/chats-screen';

// `?new` opens «New message» at once: the small window of chats leads here
export default async function MessagesPage({ searchParams }: PageProps<'/messages'>) {
  return <ChatsScreen startsNew={'new' in (await searchParams)} />;
}
