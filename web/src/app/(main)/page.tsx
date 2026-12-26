import { Feed } from '@/features/posts/components/feed';
import { Recommendations } from '@/features/profile/components/recommendations';
import { Tray } from '@/features/stories/tray/tray';

export default function HomePage() {
  return (
    // the row and the feed are one column, the recommendations stand beside both
    <div className="xl:grid xl:grid-cols-[470px_auto] xl:grid-rows-[auto_1fr] xl:justify-center">
      <Tray />
      {/* before the feed, which has no end: with the keyboard nobody would get past it */}
      <Recommendations className="mx-auto max-w-[470px] xl:sticky xl:top-6 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:mr-0 xl:ml-10 xl:w-80 xl:self-start" />
      <div className="min-w-0 xl:col-start-1">
        <Feed />
      </div>
    </div>
  );
}
