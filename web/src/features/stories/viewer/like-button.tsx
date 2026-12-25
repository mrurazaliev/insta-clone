'use client';

import { Heart } from 'lucide-react';
import { useRef, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { useSaveLikeMutation, type Story } from '../api';

type Like = { liked: boolean; error?: unknown };

// The likes that were changed while the viewer is open: it can come back to a Story.
export function useLikes() {
  const [saveLike] = useSaveLikeMutation();
  const [likes, setLikes] = useState<Record<string, Like>>({});
  // the last wish about each Story whose like is being saved
  const wishes = useRef(new Map<string, boolean>());

  const likeOf = ({ id, liked }: Story): Like => likes[id] ?? { liked };

  // The button changes at once. Requests about one Story go one after another, so the last wish wins on the server too.
  const toggleLike = async (story: Story) => {
    const { id } = story;
    const show = (like: Like) => setLikes((all) => ({ ...all, [id]: like }));
    let saved = likeOf(story).liked;
    show({ liked: !saved });

    const isSaving = wishes.current.has(id);
    wishes.current.set(id, !saved);
    if (isSaving) return;

    while (wishes.current.get(id) !== saved) {
      const { error } = await saveLike({ id, liked: !saved });
      if (error) {
        show({ liked: saved, error });
        break;
      }
      saved = !saved;
    }
    wishes.current.delete(id);
  };

  return { likeOf, toggleLike };
}

type Props = Like & { onToggle: () => void };

export function LikeButton({ liked, error, onToggle }: Props) {
  const t = useT();
  const label = t(liked ? 'story.unlike' : 'story.like');

  return (
    <>
      <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={onToggle} className="ml-auto">
        <Heart aria-hidden className={cn('size-6', liked && 'fill-danger text-danger')} />
      </Button>
      {/* over the lower edge of the frame, where a press still turns over */}
      {Boolean(error) && (
        <div className="pointer-events-none absolute inset-x-2 bottom-full mb-2 rounded-lg bg-popover p-2">
          <ChangeError error={error} failed="error.send" gone="story.unavailable" />
        </div>
      )}
    </>
  );
}
