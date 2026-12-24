import { useId } from 'react';
import { cn } from '@/shared/lib/utils';

type Props = React.ComponentProps<'input'> & {
  label: string;
  error?: string;
  // a control inside the field, at its end
  end?: React.ReactNode;
};

// Label, input and error of one field. The error is read together with the input.
export function TextField({ label, error, end, className, ...props }: Props) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm text-muted-foreground">
        {label}
      </label>
      <div className="flex items-center rounded-lg border bg-muted focus-within:ring-2 focus-within:ring-ring">
        <input
          id={id}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          className={cn('h-11 min-w-0 flex-1 bg-transparent px-3 text-base outline-none', className)}
          {...props}
        />
        {end}
      </div>
      {error && (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
