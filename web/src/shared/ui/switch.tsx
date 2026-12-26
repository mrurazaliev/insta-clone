import { useId } from 'react';

type Props = React.ComponentProps<'input'> & { label: string; hint: string };

// A setting that is on or off, with a line about what it does.
export function Switch({ label, hint, ...props }: Props) {
  const hintId = useId();

  return (
    <div className="flex flex-col gap-1">
      <label className="flex cursor-pointer items-center justify-between gap-4">
        {label}
        <input
          type="checkbox"
          role="switch"
          aria-describedby={hintId}
          className="relative h-6 w-10 shrink-0 cursor-pointer appearance-none rounded-full bg-muted-foreground transition-colors outline-none before:absolute before:top-0.5 before:left-0.5 before:size-5 before:rounded-full before:bg-background before:transition-transform checked:bg-primary checked:before:translate-x-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50"
          {...props}
        />
      </label>
      <p id={hintId} className="text-sm text-muted-foreground">
        {hint}
      </p>
    </div>
  );
}
