import { Feed } from '@/features/posts/components/feed';
import { Tray } from '@/features/stories/tray/tray';

export default function HomePage() {
  return (
    <>
      <Tray />
      <Feed />
    </>
  );
}
