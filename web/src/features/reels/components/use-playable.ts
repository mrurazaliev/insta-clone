import type { Post } from '@/features/posts/api';
import { useAppDispatch } from '@/shared/store/hooks';
import { reelsApi } from '../api';

// What the player needs of a Reel.
export function usePlayable({ id, author, photos, video }: Post) {
  const dispatch = useAppDispatch();
  const renew = async () =>
    (await dispatch(reelsApi.endpoints.getNewVideoLink.initiate(id, { forceRefetch: true, subscribe: false }))).data;

  return { author, cover: photos[0]!, link: video!.link, renew };
}
