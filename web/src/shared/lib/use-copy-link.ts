import { useState } from 'react';

// Only in the browser: the server does not know the address of the site.
export const postLink = (postId: string) => `${window.location.origin}/p/${postId}`;

// Copies the address of a post. `copied` is undefined until it was tried.
export function useCopyLink(postId: string) {
  const [copied, setCopied] = useState<boolean>();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(postLink(postId));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return { copied, copy };
}
