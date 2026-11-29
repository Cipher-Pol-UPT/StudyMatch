import { ClipboardCheck } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { getAcademicYears } from '../../api/academicYears';
import { isBackendError } from '../../api/errors';
import { getMySubjectEditions } from '../../api/studentDirectory';
import {
  approveTutorApplication, getPendingTutorApplications, rejectTutorApplication, type PendingTutorApplicationData,
} from '../../api/tutorApplications';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Avatar, Button, Card, ConfirmDialog, EmptyState, Rating, Select, useToast } from '../../studymatch-ui';
import './tutorApplications.css';

async function getCurrentSubjects() {
  const [editions, years] = await Promise.all([getMySubjectEditions(), getAcademicYears()]);
  return editions.filter(edition => edition.academicYear === years[0]?.startYear).map(edition => edition.subject);
}

export function TeacherTutorApplicationsPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const subjects = useRemoteData('tutor-application-subjects', getCurrentSubjects);
  const subject = subjects.data?.find(item => String(item.id) === params.get('subjectId')) ?? subjects.data?.[0];

  return (
    <div className="role-page tutor-applications">
      <header>
        <h1 className="sm-h2">{t('workspace.sections.tutorApplications')}</h1>
        <p className="sm-caption">{t('workspace.descriptions.tutorApplications')}</p>
      </header>
      {subjects.loading || subjects.error !== undefined ? (
        <DataLoadState error={subjects.error} retry={subjects.retry} />
      ) : subject ? (
        <>
          <Select label={t('tutoring.subject')} value={String(subject.id)}
            options={subjects.data?.map(item => ({ value: String(item.id), label: `${item.name} (${item.code})` })) ?? []}
            onChange={event => setParams({ subjectId: event.target.value })} />
          <PendingApplications key={subject.id} subjectId={subject.id} />
        </>
      ) : (
        <EmptyState icon={ClipboardCheck} title={t('tutorApplications.noSubjects')} />
      )}
    </div>
  );
}

function PendingApplications({ subjectId }: { subjectId: number }) {
  const { t } = useTranslation();
  const toast = useToast();
  const load = useCallback(() => getPendingTutorApplications(subjectId), [subjectId]);
  const applications = useRemoteData(`tutor-applications:${subjectId}`, load);
  const [decided, setDecided] = useState<number[]>([]);
  const [busy, setBusy] = useState<number | null>(null);
  const [rejecting, setRejecting] = useState<PendingTutorApplicationData | null>(null);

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

  if (applications.loading || applications.error !== undefined) {
    return <DataLoadState error={applications.error} retry={applications.retry} />;
  }

  const pending = applications.data?.filter(application => !decided.includes(application.applicationId)) ?? [];
  return (
    <>
      {pending.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title={t('tutorApplications.empty')} />
      ) : (
        <div className="tutor-applications__list">
          {pending.map(application => (
            <Card as="article" outline key={application.applicationId} className="tutor-applications__card">
              <header className="tutor-applications__applicant">
                <Avatar name={application.studentName} />
                <div>
                  <h2>{application.studentName}</h2>
                  <p className="sm-caption">{application.studentNumber}</p>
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
      {rejecting && (
        <ConfirmDialog open tone="danger" onClose={() => setRejecting(null)}
          title={t('tutorApplications.rejectTitle')} description={t('tutorApplications.rejectDescription', { name: rejecting.studentName })}
          reason={{ label: t('tutorApplications.reason'), maxLength: 500 }} confirmLabel={t('tutorApplications.reject')}
          onConfirm={reason => decide(rejecting.applicationId, reason)} />
      )}
    </>
  );
}
