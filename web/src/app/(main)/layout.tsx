import { PostWindowsProvider } from '@/features/posts/components/post-windows';
import { CreateMenuItem } from '@/features/posts/create/create-button';
import { CreateWindowProvider } from '@/features/posts/create/create-window';
import { AppShell } from '@/shared/layout/app-shell';

export default function MainLayout({ children }: LayoutProps<'/'>) {
  return (
    <CreateWindowProvider>
      <PostWindowsProvider>
        <AppShell createItem={<CreateMenuItem />}>{children}</AppShell>
      </PostWindowsProvider>
    </CreateWindowProvider>
  );
}
