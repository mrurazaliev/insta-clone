import { PhoneMissed, VideoOff } from 'lucide-react';
import { useT } from '@/shared/lib/i18n/use-t';

// What a call that nobody answered leaves in the chat (028-AC5).
export function MissedCall({ kind }: { kind: 'missed_call' | 'missed_video_call' }) {
  const t = useT();
  const Icon = kind === 'missed_call' ? PhoneMissed : VideoOff;

  return (
    <p className="flex items-center gap-2 rounded-2xl border px-3 py-2">
      <Icon aria-hidden className="size-5 shrink-0 text-danger" />
      {t(kind === 'missed_call' ? 'call.missed' : 'call.missedVideo')}
    </p>
  );
}
