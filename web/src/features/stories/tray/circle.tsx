import { Avatar } from '@/shared/ui/avatar';
import { Ring } from '../ring';

type Props = {
  // whose circle it is
  username: string;
  avatar: string | null;
  // the words under the circle
  text: string;
  // what screen readers say, if not the words under the circle
  label?: string;
  // active Stories that are worth opening
  ring: boolean;
  onClick: () => void;
  disabled?: boolean;
};

export function Circle({ username, avatar, text, label, ring, onClick, disabled }: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      title={text}
      onClick={onClick}
      disabled={disabled}
      className="flex w-19 flex-col items-center gap-1 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Ring shown={ring}>
        <Avatar username={username} link={avatar} letter className="size-16 border-2 border-background text-2xl font-semibold text-foreground" />
      </Ring>
      <span className="w-full truncate text-center text-xs">{text}</span>
    </button>
  );
}
