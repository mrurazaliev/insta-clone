import { CallProvider } from '@/features/calls/call-provider';
import { NewsWatcher, UnreadCount } from '@/features/chats/unread-count';
import { SendPostProvider } from '@/features/chats/send/send-post-window';
import { ChatWindow } from '@/features/chats/window/chat-window';
import { NewCount } from '@/features/notifications/components/new-count';
import { PostWindowsProvider } from '@/features/posts/components/post-windows';
import { CreateMenuItem } from '@/features/posts/create/create-button';
import { CreateWindowProvider } from '@/features/posts/create/create-window';
import { CreateReelProvider } from '@/features/reels/create/create-reel';
import { CreateStoryProvider } from '@/features/stories/create/create-story';
import { SharePostProvider } from '@/features/stories/create/share-post';
import { ViewerProvider } from '@/features/stories/viewer/viewer-provider';
import { AppShell } from '@/shared/layout/app-shell';
import { AccountTabs } from '@/features/accounts/components/account-tabs';
import { OwnPhoto } from './own-photo';

export default function MainLayout({ children, window }: LayoutProps<'/'>) {
  return (
    <CallProvider>
      <SharePostProvider>
        <SendPostProvider>
          <CreateReelProvider>
            <CreateWindowProvider>
              <PostWindowsProvider>
                <CreateStoryProvider>
                  <ViewerProvider>
                    <AccountTabs />
                    <NewsWatcher />
                    <AppShell createItem={<CreateMenuItem />} photo={<OwnPhoto />} newChats={<UnreadCount />} newNotifications={<NewCount />}>
                      {children}
                    </AppShell>
                    <ChatWindow />
                    {window}
                  </ViewerProvider>
                </CreateStoryProvider>
              </PostWindowsProvider>
            </CreateWindowProvider>
          </CreateReelProvider>
        </SendPostProvider>
      </SharePostProvider>
    </CallProvider>
  );
}
