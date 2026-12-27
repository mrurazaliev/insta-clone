'use client';

import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { ChangeError } from '@/shared/ui/change-error';
import { Dialog } from '@/shared/ui/dialog';
import { LoadState } from '@/shared/ui/load-state';
import { errorData } from '@/shared/api/api-error';
import { openPage } from '@/shared/lib/open-page';
import { useGetAccountsQuery, useRemoveAccountMutation, useSwitchAccountMutation } from '../api';
import { tellTabs } from '../tabs';
import { AccountList } from './account-list';
import { AddAccountForm } from './add-account-form';

// The accounts of this browser. A press on another one switches to it.
export function AccountsWindow({ onClose }: { onClose: () => void }) {
  const t = useT();
  const list = useGetAccountsQuery();
  const [switchAccount] = useSwitchAccountMutation();
  const [removeAccount] = useRemoveAccountMutation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [again, setAgain] = useState<string>();

  const run = async (work: () => Promise<{ error?: unknown }>, username?: string) => {
    setBusy(true);
    setError(undefined);
    const result = await work();
    setBusy(false);
    if (!result.error) {
      if (username) {
        tellTabs();
        openPage('/');
      }
      return;
    }
    if (username && errorData(result.error).code === 'not_found') setAgain(username);
    else setError(result.error);
  };

  return (
    <Dialog title={t('accounts.switch')} locked={busy} onClose={onClose}>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-2">
        <LoadState request={list}>
          {({ accounts }) => (
            <AccountList
              accounts={accounts}
              locked={busy}
              onSwitch={(username) => void run(() => switchAccount({ username }), username)}
              onRemove={(username) => void run(() => removeAccount(username))}
            />
          )}
        </LoadState>
        <ChangeError error={error} failed="error.send" />
        <AddAccountForm loginName={again} />
      </div>
    </Dialog>
  );
}
