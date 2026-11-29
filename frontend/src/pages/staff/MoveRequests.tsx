import { ArrowRightLeft, CalendarCheck } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isBackendError } from '../../api/errors';
import { acceptMoveRequest, getMoveOptions, getMoveRequests, rejectMoveRequest } from '../../api/schedules';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Banner, Button, Card, ConfirmDialog, Dialog, EmptyState, Table, WeekTimetable, useToast, type TimetableItem } from '../../studymatch-ui';
import type { MoveOptionData, MoveRequestData, WeekDay } from '../../types/schedules';

const DAYS: WeekDay[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'];
// any Monday, the options only have weekdays and times
const TEMPLATE_MONDAY = '2024-01-01';
const dateOf = (day: WeekDay) => `2024-01-0${DAYS.indexOf(day) + 1}`;

// MONDAY as the user's language names it: 1 January 2024 was a Monday
const weekdayName =(day: WeekDay, language: string) =>
  new Intl.DateTimeFormat(language, { weekday: 'long' }).format(new Date(2024, 0, 1 + DAYS.indexOf(day)));

interface MoveRequestsProps { startYear: number; semester: number; onMoved: () => void }

// Staff → Schedule → Move requests (#350): the semester's open requests, each opens its options
export function MoveRequests({ startYear, semester, onMoved }: MoveRequestsProps) {
  const { t, i18n } = useTranslation();
  const [version, setVersion] = useState(0);
  const [opened, setOpened] = useState<MoveRequestData | null>(null);
  const load = useCallback(() => getMoveRequests(startYear, semester), [startYear, semester]);
  const requests = useRemoteData(`move-requests|${startYear}|${semester}|${version}`, load);

  // answered: the list loads again, and the timetable too when the class moved
  const answered = (moved: boolean) => {
    setOpened(null);
    setVersion(value => value + 1);
    if (moved) onMoved();
  };

  return (
    <Card className="schedule__moves">
      <h2 className="sm-h4">{t('moveRequests.title')}</h2>
      {requests.loading || requests.error !== undefined ? (
        <DataLoadState error={requests.error} retry={requests.retry} />
      ) : requests.data?.length === 0 ? (
        <EmptyState icon={CalendarCheck} title={t('moveRequests.none')} body={t('moveRequests.noneBody')} />
      ) : (
        <Table<MoveRequestData> rows={requests.data ?? []} rowKey={row => row.id} columns={[
          { key: 'teacher', header: t('moveRequests.teacher'), render: row => row.teacher },
          { key: 'class', header: t('moveRequests.class'), render: row => `${row.subject} · ${row.classSection}` },
          { key: 'time', header: t('moveRequests.time'), render: row => `${weekdayName(row.day, i18n.language)} ${row.start}` },
          { key: 'open', header: '', align: 'right', render: row => (
            <Button size="sm" variant="secondary" onClick={() => setOpened(row)}>{t('moveRequests.open')}</Button>
          ) },
        ]} />
      )}
      {opened && (
        <MoveRequestDialog request={opened} startYear={startYear} semester={semester}
          onAnswered={answered} onClose={() => setOpened(null)} onStale={() => setVersion(value => value + 1)} />
      )}
    </Card>
  );
}

interface MoveRequestDialogProps {
  request: MoveRequestData;
  startYear: number;
  semester: number;
  onAnswered: (moved: boolean) => void;
  // someone else answered it, the list loads again
  onStale: () => void;
  onClose: () => void;
}

// the options on a week grid, the lowest penalty first; picking one asks first
function MoveRequestDialog({ request, startYear, semester, onAnswered, onStale, onClose }: MoveRequestDialogProps) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const load = useCallback(() => getMoveOptions(startYear, semester, request.id), [startYear, semester, request.id]);
  const options = useRemoteData(`move-options|${request.id}`, load);
  const [picked, setPicked] = useState<MoveOptionData | null>(null);
  const [error, setError] = useState<unknown>();
  const [rejecting, setRejecting] = useState(false);
  const closed = isBackendError(error) && error.code === 'MOVE_REQUEST_CLOSED';

  const failed = (reason: unknown) => {
    setError(reason);
    if (!isBackendError(reason)) return;
    // the timetable changed since the options loaded, so they load again
    if (reason.code === 'MOVE_OPTION_INVALID') options.retry();
    if (reason.code === 'MOVE_REQUEST_CLOSED') onStale();
  };

  async function accept(option: MoveOptionData) {
    setError(undefined);
    try {
      await acceptMoveRequest(startYear, semester, request.id, { day: option.day, start: option.start, roomId: option.roomId });
      toast.success(t('moveRequests.moved'));
      onAnswered(true);
    } catch (reason) {
      failed(reason);
    }
  }

  async function reject() {
    setError(undefined);
    setRejecting(true);
    try {
      await rejectMoveRequest(startYear, semester, request.id);
      toast.success(t('moveRequests.rejected'));
      onAnswered(false);
    } catch (reason) {
      failed(reason);
    } finally {
      setRejecting(false);
    }
  }

  const when = (option: MoveOptionData) => `${weekdayName(option.day, i18n.language)} ${option.start} – ${option.end}`;
  const items: TimetableItem[] = (options.data ?? []).map((option, index) => ({
    id: `${option.day}-${option.start}-${option.roomId}`,
    title: t('moveRequests.option', { number: index + 1 }),
    details: [option.room, t('moveRequests.penalty', { penalty: option.penalty })],
    start: `${dateOf(option.day)}T${option.start}:00`, end: `${dateOf(option.day)}T${option.end}:00`,
  }));
  const errorText = isBackendError(error) ? t(`errors.${error.code}`, error.params ?? {}) : t('common.unexpectedError');

  return (
    <>
      <Dialog open onClose={onClose} size="xl" icon={ArrowRightLeft}
        title={t('moveRequests.dialogTitle', { subject: request.subject, classSection: request.classSection })}
        description={t('moveRequests.dialogBody', { teacher: request.teacher, day: weekdayName(request.day, i18n.language), start: request.start })}
        footer={<>
          <Button variant="secondary" onClick={onClose}>{t('ui.cancel')}</Button>
          <Button variant="danger" loading={rejecting} disabled={closed} onClick={() => void reject()}>{t('moveRequests.reject')}</Button>
        </>}>
        <div className="schedule__options">
          {error !== undefined && <Banner tone="danger">{errorText}</Banner>}
          {options.loading || options.error !== undefined ? (
            <DataLoadState error={options.error} retry={options.retry} />
          ) : items.length === 0 ? (
            <p className="sm-caption">{t('moveRequests.noOptions')}</p>
          ) : (
            <>
              <ul className="schedule__option-list">
                {(options.data ?? []).map((option, index) => (
                  <li key={items[index].id}>
                    <span><strong>{t('moveRequests.option', { number: index + 1 })}</strong> {when(option)} · {option.room}</span>
                    <span className="sm-caption">{t('moveRequests.penalty', { penalty: option.penalty })}</span>
                    <Button size="sm" disabled={closed} onClick={() => setPicked(option)}>{t('moveRequests.pick')}</Button>
                  </li>
                ))}
              </ul>
              <WeekTimetable weekStart={TEMPLATE_MONDAY} items={items} label={t('moveRequests.grid')} />
            </>
          )}
        </div>
      </Dialog>
      <ConfirmDialog open={picked !== null} onClose={() => setPicked(null)} icon={ArrowRightLeft}
        title={t('moveRequests.confirmTitle')} confirmLabel={t('moveRequests.confirm')}
        description={picked && t('moveRequests.confirmBody', { subject: request.subject, classSection: request.classSection, when: when(picked), room: picked.room })}
        onConfirm={() => picked ? accept(picked) : undefined} />
    </>
  );
}
