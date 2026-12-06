import { ClipboardCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { isBackendError } from '../../api/errors';
import { approveTutorApplication, rejectTutorApplication, type PendingTutorApplicationData } from '../../api/tutorApplications';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Avatar, Button, Card, ConfirmDialog, EmptyState, Rating, Select, useToast } from '../../studymatch-ui';
import type { SubjectData } from '../../types/subjects';
import { getPendingBySubject, useTutorApplicationsPending } from './tutorApplicationsPending';
import './tutorApplications.css';

type Application = PendingTutorApplicationData & { subject: SubjectData };

// opens on every subject you teach this year, each option saying how many are waiting (#527); ?subjectId= picks one
export function TeacherTutorApplicationsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const subjects = useRemoteData('tutor-applications', getPendingBySubject);
  const menu = useTutorApplicationsPending();
  const [decided, setDecided] = useState<number[]>([]);
  const [busy, setBusy] = useState<number | null>(null);
  const [rejecting, setRejecting] = useState<Application | null>(null);

  const remaining = subjects.data?.map(({ subject, applications }) => ({
    subject, applications: applications.filter(application => !decided.includes(application.applicationId)),
  }));
  const total = remaining?.reduce((sum, item) => sum + item.applications.length, 0);
  // the menu's count follows what's left here
  const setMenu = menu.set;
  useEffect(() => { if (total !== undefined) setMenu(total); }, [total, setMenu]);

  async function decide(id: number, reason?: string) {
    if (busy !== null) return;
    setBusy(id);
    try {
      if (reason === undefined) await approveTutorApplication(id);
      else await rejectTutorApplication(id, reason);
      toast.success(t(reason === undefined ? 'tutorApplications.approved' : 'tutorApplications.rejected'));
    } catch (error) {
      const backendError = isBackendError(error) ? error : null;
      const message = backendError ? t(`errors.${backendError.code}`, backendError.params ?? {}) : t('common.unexpectedError');
      if (backendError?.code !== 'APPLICATION_ALREADY_DECIDED') {
        if (reason !== undefined) throw error;
        toast.danger(message);
        return;
      }
      toast.warning(message);
    } finally {
      setBusy(null);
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

  const selected = remaining.find(item => String(item.subject.id) === params.get('subjectId'));
  const shown: Application[] = (selected ? [selected] : remaining)
    .flatMap(({ subject, applications }) => applications.map(application => ({ ...application, subject })));
  const label = (subject: SubjectData) => `${subject.name} (${subject.code})`;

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
          {shown.length === 0 ? (
            <EmptyState icon={ClipboardCheck} title={t('tutorApplications.empty')} />
          ) : (
            <div className="tutor-applications__list">
              {shown.map(application => (
                <Card as="article" outline key={application.applicationId} className="tutor-applications__card">
                  <header className="tutor-applications__applicant">
                    <Avatar name={application.studentName} />
                    <div>
                      <h2>{application.studentName}</h2>
                      <p className="sm-caption">{application.studentNumber}</p>
                      {/* with every subject showing, each card says which one it's for */}
                      {!selected && <p className="sm-caption">{label(application.subject)}</p>}
                    </div>
                  </header>
                  <dl className="tutor-applications__results">
                    <div><dt>{t('tutoring.grade')}</dt><dd>{application.finalGrade}/20</dd></div>
                    <div><dt>{t('tutoring.position')}</dt><dd>{application.position}</dd></div>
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
                  <div className="tutor-applications__actions">
                    <Button variant="secondary" disabled={busy !== null} onClick={() => setRejecting(application)}>
                      {t('tutorApplications.reject')}
                    </Button>
                    <Button loading={busy === application.applicationId && rejecting === null} disabled={busy !== null}
                      onClick={() => void decide(application.applicationId)}>
                      {t('tutorApplications.approve')}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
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

function Heading() {
  const { t } = useTranslation();
  return (
    <header>
      <h1 className="sm-h2">{t('workspace.sections.tutorApplications')}</h1>
      <p className="sm-caption">{t('workspace.descriptions.tutorApplications')}</p>
    </header>
  );
}
