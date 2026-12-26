import type { Story } from '../api';
import { useProgress, useVideoProgress } from './use-progress';

const photoTime = 5_000;

type Props = {
  // how many Stories the author has here, and which of them is open
  total: number;
  open: number;
  // another value starts the open bar from the beginning
  turn: string;
  running: boolean;
  kind: Story['kind'];
  // when it has loaded
  video?: HTMLVideoElement;
  onEnd: () => void;
  // the browser does not let the video start by itself
  onRefused: () => void;
};

// A bar for each Story of the author. The buttons say the same to those who cannot see them.
export function Bars({ total, open, turn, kind, ...time }: Props) {
  const OpenBar = kind === 'video' ? VideoBar : PhotoBar;

  return (
    // the gaps never take the place of the bars, however many there are
    <div aria-hidden className="flex" style={{ columnGap: `min(0.25rem, ${20 / total}%)` }}>
      {Array.from({ length: total }, (_, index) =>
        index === open ? <OpenBar key={turn} {...time} /> : <Bar key={index} share={index < open ? 1 : 0} />,
      )}
    </div>
  );
}

type Time = Pick<Props, 'running' | 'video' | 'onEnd' | 'onRefused'>;

const PhotoBar = ({ running, onEnd }: Time) => <Bar share={useProgress(running, photoTime, onEnd)} />;

const VideoBar = ({ running, video, onEnd, onRefused }: Time) => <Bar share={useVideoProgress(video, running, onEnd, onRefused)} />;

const Bar = ({ share }: { share: number }) => (
  <span data-bar className="h-0.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/40">
    <span className="block h-full bg-white" style={{ width: `${share * 100}%` }} />
  </span>
);
