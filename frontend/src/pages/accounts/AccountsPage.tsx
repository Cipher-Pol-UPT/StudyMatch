import { ShieldCheck, ShieldOff, UserSearch } from 'lucide-react';
import { useCallback, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { getAccounts, unblockAccount } from '../../api/accounts';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import {
  Button, ConfirmDialog, EmptyState, Pagination, Select, StatusPill, Table, TextField, useToast, type TableColumn,
} from '../../studymatch-ui';
import type { AccountSummaryData, BlockedAccountData } from '../../types/accounts';
import { AccountStatus } from '../../types/enums';
import { BlockAccountDialog } from './BlockAccountDialog';
import '../../styles/studentDirectory.css';
import './accountsPage.css';

const FILTERS = ['search', 'status'];

// Admin → Accounts: every account, searchable, with Block or Unblock on its row (#28)
export function AccountsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const pageValue = Number(params.get('page') ?? 0);
  const page = Number.isSafeInteger(pageValue) && pageValue >= 0 ? pageValue : 0;
  const normalized = new URLSearchParams();
  for (const key of FILTERS) {
    const value = params.get(key)?.trim();
    if (value) normalized.set(key, value);
  }
  normalized.set('page', String(page));
  const query = normalized.toString();
  const load = useCallback(() => getAccounts(query), [query]);
  const accounts = useRemoteData(query, load);
  // blocked or unblocked here, newer than what was loaded
  const [changed, setChanged] = useState<Record<number, AccountSummaryData>>({});
  const [blocking, setBlocking] = useState<AccountSummaryData>();
  const [unblocking, setUnblocking] = useState<AccountSummaryData>();
  const filtered = FILTERS.some(key => Boolean(params.get(key)?.trim()));
  const rows = (accounts.data?.content ?? []).map(account => changed[account.number] ?? account);
  const clear = () => setParams({});
  const update = (account: AccountSummaryData) => setChanged(current => ({ ...current, [account.number]: account }));

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    for (const key of FILTERS) {
      const value = String(data.get(key) ?? '').trim();
      if (value) next.set(key, value);
    }
    setParams(next);
  }

  function changePage(nextPage: number) {
    const updated = new URLSearchParams(params);
    updated.set('page', String(nextPage - 1));
    setParams(updated);
  }

  function blocked({ account }: BlockedAccountData) {
    update(account);
    setBlocking(undefined);
    toast.success(t('accounts.blocked', { name: account.name }));
  }

  async function unblock(account: AccountSummaryData) {
    const saved = await unblockAccount(account.number);
    update(saved);
    toast.success(t('accounts.unblocked', { name: saved.name }));
  }

  const columns: TableColumn<AccountSummaryData>[] = [
    { key: 'number', header: t('directory.number') },
    { key: 'name', header: t('directory.name') },
    { key: 'institutionalEmail', header: t('fields.institutionalEmail') },
    { key: 'role', header: t('accounts.role'), render: row => t(`roles.${row.role}`) },
    {
      key: 'accountStatus', header: t('directory.status'),
      render: row => <StatusPill tone={row.accountStatus === 'ACTIVE' ? 'success' : 'danger'}>{t(`accountStatuses.${row.accountStatus}`)}</StatusPill>,
    },
    {
      key: 'actions', header: <span className="sm-visually-hidden">{t('ui.actions')}</span>, align: 'right',
      render: row => row.role === 'ADMIN' ? null : row.accountStatus === 'BLOCKED' ? (
        <Button size="sm" variant="secondary" icon={ShieldCheck} aria-label={t('accounts.unblockOf', { name: row.name })}
          onClick={() => setUnblocking(row)}>
          {t('accounts.unblock')}
        </Button>
      ) : (
        <Button size="sm" variant="secondary" icon={ShieldOff} aria-label={t('accounts.blockOf', { name: row.name })}
          onClick={() => setBlocking(row)}>
          {t('accounts.block')}
        </Button>
      ),
    },
  ];

  return (
    <div className="role-page directory-page">
      <header>
        <h1 className="sm-h2">{t('workspace.sections.accounts')}</h1>
        <p className="sm-caption">{t('accounts.listIntro')}</p>
      </header>
      <form key={query} className="directory-filters accounts-filters" onSubmit={applyFilters} aria-label={t('accounts.filters')}>
        <TextField name="search" type="search" label={t('accounts.search')} defaultValue={params.get('search') ?? ''} />
        <Select name="status" label={t('directory.status')} defaultValue={params.get('status') ?? ''} options={[
          { value: '', label: t('directory.allStatuses') },
          ...AccountStatus.map(status => ({ value: status, label: t(`accountStatuses.${status}`) })),
        ]} />
        <div className="directory-filter-actions">
          <Button type="submit">{t('directory.apply')}</Button>
          <Button variant="secondary" onClick={clear}>{t('directory.clear')}</Button>
        </div>
      </form>
      {accounts.loading || accounts.error !== undefined ? (
        <DataLoadState error={accounts.error} retry={accounts.retry} />
      ) : accounts.data && (
        <>
          <Table className="accounts-table" label={t('workspace.sections.accounts')} columns={columns} rows={rows}
            rowKey={row => row.number}
            empty={
              <EmptyState icon={UserSearch} title={t(filtered ? 'accounts.noMatches' : 'accounts.none')}
                body={filtered ? t('accounts.clearHint') : undefined}
                action={filtered && <Button variant="secondary" onClick={clear}>{t('directory.clear')}</Button>} />
            } />
          <Pagination page={accounts.data.page + 1} pageCount={accounts.data.totalPages}
            info={t('accounts.total', { count: accounts.data.totalElements })} onPageChange={changePage} />
        </>
      )}
      {blocking && <BlockAccountDialog key={blocking.number} account={blocking} onClose={() => setBlocking(undefined)} onBlocked={blocked} />}
      <ConfirmDialog open={unblocking !== undefined} onClose={() => setUnblocking(undefined)}
        title={t('accounts.unblockTitle', { name: unblocking?.name })} description={t('accounts.unblockBody')}
        confirmLabel={t('accounts.unblock')} icon={ShieldCheck} onConfirm={async () => { if (unblocking) await unblock(unblocking); }} />
    </div>
  );
}
