'use client';

import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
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
  const [adding, setAdding] = useState(false);
  const [sending, setSending] = useState(false);
  const showForm = adding || Boolean(again);
  const locked = busy || sending;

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
    <Dialog title={t('accounts.switch')} locked={locked} onClose={() => !locked && onClose()}>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-2">
        {showForm ? (
          <AddAccountForm
            loginName={again}
            onBack={() => {
              setAdding(false);
              setAgain(undefined);
            }}
            onSending={setSending}
          />
        ) : (
          <>
            <LoadState request={list}>
              {({ accounts }) => (
                <AccountList
                  accounts={accounts}
                  locked={locked}
                  onSwitch={(username) => void run(() => switchAccount({ username }), username)}
                  onRemove={(username) => void run(() => removeAccount(username))}
                />
              )}
            </LoadState>
            <ChangeError error={error} failed="error.send" />
            <Button type="button" variant="ghost" className="mx-2 mb-2 min-h-11" disabled={locked} onClick={() => setAdding(true)}>
              {t('accounts.add')}
            </Button>
          </>
        )}
      </div>
    </Dialog>
  );
}
