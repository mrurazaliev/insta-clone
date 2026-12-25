import { CreateMenuItem } from '@/features/posts/create/create-button';
import { CreateWindowProvider } from '@/features/posts/create/create-window';
import { AppShell } from '@/shared/layout/app-shell';

export default function MainLayout({ children }: LayoutProps<'/'>) {
  return (
    <CreateWindowProvider>
      <AppShell createItem={<CreateMenuItem />}>{children}</AppShell>
    </CreateWindowProvider>
  );
}
