// The addresses that open other applications with a link. They need no key, and nothing but the link leaves (039).
export function shareLinks(link: string) {
  const it = encodeURIComponent(link);
  return {
    // Facebook does not describe this address: it may stop working one day
    Facebook: `https://www.facebook.com/sharer/sharer.php?u=${it}`,
    WhatsApp: `https://wa.me/?text=${it}`,
    Email: `mailto:?body=${it}`,
    Threads: `https://www.threads.com/intent/post?url=${it}`,
    X: `https://x.com/intent/post?url=${it}`,
  };
}

export type ShareApp = keyof ReturnType<typeof shareLinks>;
