import { PostWindow } from '@/features/posts/components/post-window';

// A post opened by a link stands above the page with that link; opened by its address, it is a page (p/[id]).
export default async function PostAbovePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PostWindow key={id} id={id} />;
}
