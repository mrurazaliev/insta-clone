'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from './button';
import { TextField } from './text-field';

export function PasswordField(props: Omit<React.ComponentProps<typeof TextField>, 'type' | 'end'>) {
  const t = useT();
  const [shown, setShown] = useState(false);
  const label = t(shown ? 'auth.hidePassword' : 'auth.showPassword');
  const Icon = shown ? EyeOff : Eye;

  return (
    <TextField
      {...props}
      type={shown ? 'text' : 'password'}
      end={
        <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={() => setShown(!shown)}>
          <Icon aria-hidden className="size-5" />
        </Button>
      }
    />
  );
}
