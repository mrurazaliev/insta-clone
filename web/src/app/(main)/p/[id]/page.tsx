import { PostScreen } from '@/features/posts/components/post-screen';

export default async function PostPage({ params }: PageProps<'/p/[id]'>) {
  const { id } = await params;
  return <PostScreen key={id} id={id} />;
}
