import { X } from 'lucide-react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';

type Props = { preview: string; disabled: boolean; onRemove: () => void };

// The photo that will be sent, above the field.
export function ChosenPhoto({ preview, disabled, onRemove }: Props) {
  const t = useT();

  return (
    <div className="flex items-start gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element -- a file of the device */}
      <img src={preview} alt={t('chat.photo')} className="max-h-24 max-w-48 rounded-lg" />
      <Button variant="ghost" size="icon" aria-label={t('chat.removePhoto')} disabled={disabled} onClick={onRemove}>
        <X aria-hidden className="size-5" />
      </Button>
    </div>
  );
}
