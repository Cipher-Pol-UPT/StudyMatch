import { ClipboardCheck } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { isBackendError } from '../../api/errors';
import { approveTutorApplication, rejectTutorApplication, type SubjectTutorApplicationData } from '../../api/tutorApplications';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Avatar, Button, Card, ConfirmDialog, EmptyState, Rating, Select, StatusPill, Tabs, tabPanelProps, useToast } from '../../studymatch-ui';
import type { SubjectData } from '../../types/subjects';
import { getDecidedBySubject, getPendingBySubject, useTutorApplicationsPending, type SubjectApplications } from './tutorApplicationsPending';
import './tutorApplications.css';

type Application = SubjectTutorApplicationData & { subject: SubjectData };
type View = 'pending' | 'decided';

// opens on every subject you teach this year, each option saying how many are waiting (#527); ?subjectId= picks one.
// Decided lists the ones already approved or rejected, so a decision can still be found (#666)
export function TeacherTutorApplicationsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const subjects = useRemoteData('tutor-applications', getPendingBySubject);
  const menu = useTutorApplicationsPending();
  const [view, setView] = useState<View>('pending');
  const [decided, setDecided] = useState<number[]>([]);
  const [approving, setApproving] = useState<Application | null>(null);
  const [rejecting, setRejecting] = useState<Application | null>(null);

  const remaining = subjects.data?.map(({ subject, applications }) => ({
    subject, applications: applications.filter(application => !decided.includes(application.applicationId)),
  }));
  const total = remaining?.reduce((sum, item) => sum + item.applications.length, 0);
  // the menu's count follows what's left here
  const setMenu = menu.set;
  useEffect(() => { if (total !== undefined) setMenu(total); }, [total, setMenu]);

  // asked when Decided opens, and again after each decision (the key changes) so the new one is there
  const taught = subjects.data;
  const loadDecided = useCallback((): Promise<SubjectApplications[] | null> => (view === 'decided' && taught
    ? getDecidedBySubject(taught.map(item => item.subject)) : Promise.resolve(null)), [view, taught]);
  const decidedLists = useRemoteData(`decided:${view}:${decided.length}`, loadDecided);

  // both throw what the backend refused, so the dialog shows it and stays open; one already decided elsewhere just
  // leaves the list, with a warning
  async function decide(id: number, reason?: string) {
    try {
      if (reason === undefined) await approveTutorApplication(id);
      else await rejectTutorApplication(id, reason);
      toast.success(t(reason === undefined ? 'tutorApplications.approved' : 'tutorApplications.rejected'));
    } catch (error) {
      if (!isBackendError(error) || error.code !== 'APPLICATION_ALREADY_DECIDED') throw error;
      toast.warning(t(`errors.${error.code}`, error.params ?? {}));
    }
    setDecided(current => [...current, id]);
  }

  if (subjects.loading || subjects.error !== undefined || !remaining) {
    return (
      <div className="role-page tutor-applications">
        <Heading />
        <DataLoadState error={subjects.error} retry={subjects.retry} />
      </div>
    );
  }

  const selectedId = params.get('subjectId');
  const selected = remaining.find(item => String(item.subject.id) === selectedId);
  const inView = (lists: SubjectApplications[]): Application[] => (selected ? lists.filter(item => item.subject.id === selected.subject.id) : lists)
    .flatMap(({ subject, applications }) => applications.map(application => ({ ...application, subject })));
  const label = (subject: SubjectData) => `${subject.name} (${subject.code})`;
  const shown = inView(remaining);

  return (
    <div className="role-page tutor-applications">
      <Heading />
      {remaining.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title={t('tutorApplications.noSubjects')} />
      ) : (
        <>
          <Select label={t('tutoring.subject')} value={selected ? String(selected.subject.id) : ''}
            options={[
              { value: '', label: t('tutorApplications.allSubjects', { count: total }) },
              ...remaining.map(item => ({
                value: String(item.subject.id),
                label: t('tutorApplications.subjectPending', { subject: label(item.subject), count: item.applications.length }),
              })),
            ]}
            onChange={event => setParams(event.target.value ? { subjectId: event.target.value } : {})} />
          <Tabs<View> idBase="tutor-applications" label={t('workspace.sections.tutorApplications')} value={view} onValueChange={setView}
            tabs={[
              { value: 'pending', label: t('tutorApplications.pending'), count: shown.length },
              { value: 'decided', label: t('tutorApplications.decided') },
            ]} />
          <div {...tabPanelProps('tutor-applications', view)}>
            {view === 'pending' ? (
              shown.length === 0 ? (
                <EmptyState icon={ClipboardCheck} title={t('tutorApplications.empty')} />
              ) : (
                <div className="tutor-applications__list">
                  {shown.map(application => (
                    <ApplicationCard key={application.applicationId} application={application} subject={selected ? null : label(application.subject)}>
                      <div className="tutor-applications__actions">
                        <Button variant="secondary" onClick={() => setRejecting(application)}>{t('tutorApplications.reject')}</Button>
                        <Button onClick={() => setApproving(application)}>{t('tutorApplications.approve')}</Button>
                      </div>
                    </ApplicationCard>
                  ))}
                </div>
              )
            ) : decidedLists.loading || decidedLists.error !== undefined || !decidedLists.data ? (
              <DataLoadState error={decidedLists.error} retry={decidedLists.retry} />
            ) : (
              <DecidedList applications={inView(decidedLists.data)} label={selected ? null : label} />
            )}
          </div>
        </>
      )}
      {approving && (
        <ConfirmDialog open onClose={() => setApproving(null)}
          title={t('tutorApplications.approveTitle')}
          description={t('tutorApplications.approveDescription', { name: approving.studentName, subject: label(approving.subject) })}
          confirmLabel={t('tutorApplications.approve')}
          onConfirm={() => decide(approving.applicationId)} />
      )}
      {rejecting && (
        <ConfirmDialog open tone="danger" onClose={() => setRejecting(null)}
          title={t('tutorApplications.rejectTitle')} description={t('tutorApplications.rejectDescription', { name: rejecting.studentName })}
          reason={{ label: t('tutorApplications.reason'), maxLength: 500 }} confirmLabel={t('tutorApplications.reject')}
          onConfirm={reason => decide(rejecting.applicationId, reason)} />
      )}
    </div>
  );
}

// Approved or Rejected, by whom and when, and the reason a rejection gave
function DecidedList({ applications, label }: { applications: Application[]; label: ((subject: SubjectData) => string) | null }) {
  const { t, i18n } = useTranslation();
  if (applications.length === 0) return <EmptyState icon={ClipboardCheck} title={t('tutorApplications.noDecided')} />;
  // every subject together, still the newest decision first
  const newestFirst = [...applications].sort((a, b) => (b.decidedAt ?? '').localeCompare(a.decidedAt ?? ''));
  return (
    <div className="tutor-applications__list">
      {newestFirst.map(application => (
        <ApplicationCard key={application.applicationId} application={application} subject={label ? label(application.subject) : null}>
          <div className="tutor-applications__decision">
            <StatusPill tone={application.status === 'APPROVED' ? 'success' : 'danger'}>
              {t(`tutorApplications.status.${application.status}`)}
            </StatusPill>
            {application.decidedAt && (
              <p className="sm-caption">
                {t('tutorApplications.decidedBy', {
                  name: application.decidedBy ?? '',
                  date: new Date(application.decidedAt).toLocaleDateString(i18n.language, { dateStyle: 'long' }),
                })}
              </p>
            )}
            {application.rejectionReason && (
              <p className="tutor-applications__reason">
                <span className="sm-caption">{t('tutorApplications.reasonGiven')}</span> {application.rejectionReason}
              </p>
            )}
          </div>
        </ApplicationCard>
      ))}
    </div>
  );
}

// the applicant, their grade and position, motivation and previous ratings; children go at the end
function ApplicationCard({ application, subject, children }: { application: Application; subject: string | null; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Card as="article" outline className="tutor-applications__card">
      <header className="tutor-applications__applicant">
        <Avatar name={application.studentName} />
        <div>
          <h2>{application.studentName}</h2>
          <p className="sm-caption">{application.studentNumber}</p>
          {/* with every subject showing, each card says which one it's for */}
          {subject && <p className="sm-caption">{subject}</p>}
        </div>
      </header>
      <dl className="tutor-applications__results">
        <div><dt>{t('tutoring.grade')}</dt><dd>{application.finalGrade === null ? '—' : `${application.finalGrade}/20`}</dd></div>
        <div><dt>{t('tutoring.position')}</dt><dd>{application.position ?? '—'}</dd></div>
      </dl>
      <div>
        <h3>{t('tutorApplications.motivation')}</h3>
        <p className="tutor-applications__motivation">{application.motivation}</p>
      </div>
      <div>
        <h3>{t('tutorApplications.previousRatings')}</h3>
        {application.previousRatings.some(rating => rating.averageRating !== null) ? (
          <ul className="tutor-applications__ratings">
            {application.previousRatings.map(rating => rating.averageRating !== null && (
              <li key={rating.subject}>
                <span>{rating.subject}</span>
                <Rating readOnly showValue size={16} value={rating.averageRating} count={rating.ratingCount} label={rating.subject} />
              </li>
            ))}
          </ul>
        ) : <p className="sm-caption">{t('tutorApplications.noRatings')}</p>}
      </div>
      {children}
    </Card>
  );
}

function Heading() {
  const { t } = useTranslation();
  return (
    <header>
      <h1 className="sm-h2">{t('workspace.sections.tutorApplications')}</h1>
      <p className="sm-caption">{t('workspace.descriptions.tutorApplications')}</p>
    </header>
  );
}
