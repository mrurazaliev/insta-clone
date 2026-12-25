import { ChatScreen } from '@/features/chats/chat/chat-screen';

export default async function ChatPage({ params }: PageProps<'/messages/[username]'>) {
  const { username } = await params;
  return <ChatScreen key={username} username={username} />;
}
