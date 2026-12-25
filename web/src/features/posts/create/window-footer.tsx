// The buttons of a step: back on the left, forward on the right.
export function WindowFooter({ children }: { children: React.ReactNode }) {
  return <footer className="flex shrink-0 items-center justify-between gap-2 border-t p-3">{children}</footer>;
}
