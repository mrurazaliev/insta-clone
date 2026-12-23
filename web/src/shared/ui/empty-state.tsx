import Link from 'next/link';
import { buttonVariants } from './button';
import { Message } from './message';

type Props = { text: string; action: string; href: string };

export function EmptyState({ text, action, href }: Props) {
  return (
    <Message text={text}>
      <Link href={href} className={buttonVariants()}>
        {action}
      </Link>
    </Message>
  );
}
