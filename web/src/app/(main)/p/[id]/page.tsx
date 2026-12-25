import { PostScreen } from '@/features/posts/components/post-screen';

export default async function PostPage({ params }: PageProps<'/p/[id]'>) {
  const { id } = await params;

  return (
    // on a phone the menu lies over the bottom of the page, on a wide screen the button of the chats
    <div className="[--below-field:3.5rem] [--height:calc(100dvh-3rem)] md:p-6 xl:[--height:calc(100dvh-7.5rem)]">
      <PostScreen key={id} id={id} />
    </div>
  );
}
