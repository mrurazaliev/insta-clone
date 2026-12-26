import Link from 'next/link';
import { buttonVariants } from './button';
import { Message } from './message';

type Props = { text: string; action: string; href: string; className?: string };

export function EmptyState({ text, action, href, className }: Props) {
  return (
    <Message text={text} className={className}>
      <Link href={href} className={buttonVariants()}>
        {action}
      </Link>
    </Message>
  );
}
