import { StoriesScreen } from '@/features/stories/viewer/viewer-provider';

export default async function StoriesPage({ params }: PageProps<'/stories/[username]'>) {
  const { username } = await params;
  return <StoriesScreen key={username} username={username} />;
}
