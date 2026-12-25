import { cn } from '@/shared/lib/utils';

type Props = {
  // whose circle it is: there are no pictures of people yet, so its first letter stands inside
  username: string;
  // the words under the circle
  text: string;
  // what screen readers say, if not the words under the circle
  label?: string;
  // active Stories that are worth opening
  ring: boolean;
  onClick: () => void;
  disabled?: boolean;
};

export function Circle({ username, text, label, ring, onClick, disabled }: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      title={text}
      onClick={onClick}
      disabled={disabled}
      className="flex w-19 flex-col items-center gap-1 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className={cn('rounded-full p-[3px]', ring && 'bg-linear-to-tr from-amber-500 via-pink-600 to-primary')}>
        <span className="flex size-16 items-center justify-center rounded-full border-2 border-background bg-muted text-2xl font-semibold">
          <span aria-hidden>{username.charAt(0).toUpperCase()}</span>
        </span>
      </span>
      <span className="w-full truncate text-center text-xs">{text}</span>
    </button>
  );
}
