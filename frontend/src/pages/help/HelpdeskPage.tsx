import { Inbox } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Button, EmptyState, Pagination, Segmented, Select, StatusPill, Table, type TableColumn } from '../../studymatch-ui';
import { TicketStatus, type Role, type TicketCategory } from '../../types/enums';
import type { QueueTicketData } from '../../types/tickets';
import { useHelpdeskOpen } from './helpdeskOpen';
import { getWholeQueue } from './helpdeskQueue';
import { askerOf, formatWhen, queueCategories, STATUS_TONE } from './ticketFormat';
import './help.css';

const PAGE_SIZE = 20;
const ALL = 'all';

// Helpdesk (#365): the tickets in your queue, Open first, filtered by status and category. The filters stay in the
// address, so coming back from a ticket keeps them
export function HelpdeskPage({ role }: { role: Role }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const loaded = useRemoteData('helpdesk-queue', getWholeQueue);
  // the side menu's count, from what the queue just loaded
  const { set: setOpen } = useHelpdeskOpen();
  const openCount = loaded.data?.openCount;
  useEffect(() => { if (openCount !== undefined) setOpen(openCount); }, [openCount, setOpen]);
  const categories = queueCategories(role);
  const status = TicketStatus.find(value => value === params.get('status')) ?? ALL;
  const category = categories.find(value => value === params.get('category')) ?? ALL;
  const filtered = status !== ALL || category !== ALL;

  const tickets = (loaded.data?.tickets.content ?? [])
    .filter(ticket => (status === ALL || ticket.status === status) && (category === ALL || ticket.category === category));
  const pageCount = Math.max(1, Math.ceil(tickets.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(params.get('page')) || 1), pageCount);
  const shown = tickets.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const filter = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value === ALL) next.delete(key); else next.set(key, value);
    next.delete('page');
    setParams(next);
  };
  const changePage = (value: number) => {
    const next = new URLSearchParams(params);
    next.set('page', String(value));
    setParams(next);
  };

  const columns: TableColumn<QueueTicketData>[] = [
    { key: 'subject', header: t('help.subject'), render: row => <span className="help__subject">{row.subject}</span> },
    {
      key: 'asker', header: t('helpdesk.from'), render: row => (
        <span className="helpdesk__asker">
          {askerOf(row)}
          {row.authorNumber === null && <span>{t('help.guest')}</span>}
        </span>
      ),
    },
    ...(categories.length > 1 ? [{ key: 'category', header: t('help.category'), render: (row: QueueTicketData) => t(`help.categories.${row.category}`) }] : []),
    { key: 'status', header: t('help.status'), render: row => <StatusPill tone={STATUS_TONE[row.status]} size="sm">{t(`help.statuses.${row.status}`)}</StatusPill> },
    { key: 'updated', header: t('help.updated'), align: 'right', render: row => formatWhen(row.updatedAt, i18n.language) },
  ];

  return (
    <div className="role-page help">
      <header>
        <h1 className="sm-h2">{t('workspace.sections.helpdesk')}</h1>
        <p className="sm-caption">{t(role === 'ADMIN' ? 'helpdesk.introAdmin' : 'helpdesk.intro')}</p>
      </header>
      {loaded.loading || loaded.error !== undefined || !loaded.data ? (
        <DataLoadState error={loaded.error} retry={loaded.retry} />
      ) : (
        <>
          <div className="helpdesk__filters">
            <Segmented<TicketStatus | typeof ALL> label={t('help.status')} value={status} size="sm" onValueChange={value => filter('status', value)}
              options={[{ value: ALL, label: t('helpdesk.all') }, ...TicketStatus.map(value => ({
                value, label: value === 'OPEN' ? t('helpdesk.openCount', { count: loaded.data?.openCount ?? 0 }) : t(`help.statuses.${value}`),
              }))]} />
            {categories.length > 1 && (
              <Select label={t('help.category')} value={category} onChange={event => filter('category', event.target.value)}
                options={[{ value: ALL, label: t('helpdesk.allCategories') }, ...categories.map((value: TicketCategory) => ({ value, label: t(`help.categories.${value}`) }))]} />
            )}
          </div>
          <Table label={t('helpdesk.queue')} columns={columns} rows={shown} rowKey={row => row.id}
            onRowClick={row => navigate(`/helpdesk/${row.id}`)}
            empty={filtered ? (
              <EmptyState icon={Inbox} title={t('helpdesk.noMatches')} body={t('helpdesk.noMatchesBody')}
                action={<Button variant="secondary" onClick={() => setParams({})}>{t('helpdesk.clear')}</Button>} />
            ) : (
              <EmptyState icon={Inbox} title={t('helpdesk.empty')} body={t('helpdesk.emptyBody')} />
            )} />
          <Pagination page={page} pageCount={pageCount} onPageChange={changePage} />
        </>
      )}
    </div>
  );
}
