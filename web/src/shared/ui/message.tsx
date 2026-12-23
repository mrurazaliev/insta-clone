// A short text in the middle of the screen with one thing to do about it.
export function Message({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-sm flex-col items-center justify-center gap-4 px-4 text-center">
      <p>{text}</p>
      {children}
    </div>
  );
}
