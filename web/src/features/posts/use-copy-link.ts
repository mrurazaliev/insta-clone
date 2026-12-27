import { useState } from 'react';

// Copies the address of a post. `copied` is undefined until it was tried.
export function useCopyLink(postId: string) {
  const [copied, setCopied] = useState<boolean>();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/p/${postId}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return { copied, copy };
}
