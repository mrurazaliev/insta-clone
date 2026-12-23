import Link from 'next/link';

// «No account yet? Sign up»: the wanted section goes along.
export function OtherScreen({ question, action, path, next }: { question: string; action: string; path: string; next?: string }) {
  return (
    <p className="text-center text-sm">
      {question}{' '}
      <Link href={next ? `${path}?next=${encodeURIComponent(next)}` : path} className="font-semibold text-link">
        {action}
      </Link>
    </p>
  );
}
