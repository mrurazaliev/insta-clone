import { Feed } from '@/features/posts/components/feed';
import { Recommendations } from '@/features/profile/components/recommendations';

export default function HomePage() {
  return (
    <div className="xl:flex xl:items-start xl:justify-center xl:gap-10">
      {/* before the feed, which has no end: with the keyboard nobody would get past it */}
      <Recommendations className="mx-auto max-w-[470px] xl:sticky xl:top-6 xl:order-last xl:mx-0 xl:w-80" />
      <div className="min-w-0 xl:w-[470px]">
        <Feed />
      </div>
    </div>
  );
}
