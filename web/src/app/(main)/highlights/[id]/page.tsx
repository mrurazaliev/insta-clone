import { HighlightScreen } from '@/features/highlights/components/highlight-screen';

export default async function HighlightPage({ params }: PageProps<'/highlights/[id]'>) {
  const { id } = await params;
  return <HighlightScreen key={id} id={id} />;
}
