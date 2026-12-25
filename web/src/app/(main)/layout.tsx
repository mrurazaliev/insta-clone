import { NewsWatcher, UnreadCount } from '@/features/chats/unread-count';
import { ChatWindow } from '@/features/chats/window/chat-window';
import { PostWindowsProvider } from '@/features/posts/components/post-windows';
import { CreateMenuItem } from '@/features/posts/create/create-button';
import { CreateWindowProvider } from '@/features/posts/create/create-window';
import { CreateStoryProvider } from '@/features/stories/create/create-story';
import { ViewerProvider } from '@/features/stories/viewer/viewer-provider';
import { AppShell } from '@/shared/layout/app-shell';

export default function MainLayout({ children }: LayoutProps<'/'>) {
  return (
    <CreateWindowProvider>
      <PostWindowsProvider>
        <CreateStoryProvider>
          <ViewerProvider>
            <NewsWatcher />
            <AppShell createItem={<CreateMenuItem />} newChats={<UnreadCount />}>
              {children}
            </AppShell>
            <ChatWindow />
          </ViewerProvider>
        </CreateStoryProvider>
      </PostWindowsProvider>
    </CreateWindowProvider>
  );
}
