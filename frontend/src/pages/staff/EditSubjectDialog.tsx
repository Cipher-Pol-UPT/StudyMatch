import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isBackendError } from '../../api/errors';
import { getCurrentEdition, updateSubject } from '../../api/subjects';
import { getTeachers } from '../../api/timetables';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Banner, Button, Dialog, NumberStepper, TextField, useFormFeedback } from '../../studymatch-ui';
import type { CurrentEditionData, SubjectData } from '../../types/subjects';
import { SectionTeachers } from './SectionTeachers';
import { SubjectTeachers } from './SubjectTeachers';
import { SubjectWeeklyPlan } from './SubjectWeeklyPlan';
import '../../styles/subjects.css';

interface EditSubjectDialogProps {
  subject: SubjectData;
  onClose: () => void;
  onSaved: (subject: SubjectData) => void;
}

// edit subject (#26): name, ECTS and the weekly plan (#339), and the teachers of this year's edition. Code and category stay, they define
// the students' category levels
export function EditSubjectDialog({ subject, onClose, onSaved }: EditSubjectDialogProps) {
  const { t } = useTranslation();
  const load = useCallback(() => getCurrentEdition(subject.id), [subject.id]);
  const edition = useRemoteData(`subject-edition:${subject.id}`, load);
  // a subject with no edition this year still has its name and ECTS to change
  const noEdition = isBackendError(edition.error) && edition.error.code === 'NOT_FOUND';
  const ready = edition.data !== undefined || noEdition;
  const [busy, setBusy] = useState(false);

  return (
    <Dialog open onClose={onClose} dismissible={!busy} title={t('subjects.editSubject')}
      description={t('subjects.editSubjectDescription')} size="lg">
      {ready ? (
        <EditSubjectForm subject={subject} edition={edition.data ?? null} onClose={onClose} onSaved={onSaved} onBusy={setBusy} />
      ) : (
        <DataLoadState error={edition.error} retry={edition.retry} />
      )}
    </Dialog>
  );
}

interface EditSubjectFormProps extends EditSubjectDialogProps {
  edition: CurrentEditionData | null;
  onBusy: (busy: boolean) => void;
}

// mounted once the edition is known, so the fields start from what's saved
function EditSubjectForm({ subject, edition, onClose, onSaved, onBusy }: EditSubjectFormProps) {
  const { t } = useTranslation();
  const teachers = useRemoteData('teachers', getTeachers);
  const feedback = useFormFeedback([], {
    AT_LEAST_ONE_TEACHER_REQUIRED: 'teachers', TEACHER_STILL_TEACHES_SECTION: 'teachers',
    INVALID_SESSION_LENGTH: 'weeklySessions', TOO_MANY_WEEKLY_SESSIONS: 'weeklySessions',
  });
  const [name, setName] = useState(subject.name);
  const [ects, setEcts] = useState(subject.ects);
  const [weeklySessions, setWeeklySessions] = useState(subject.weeklySessions);
  const [teacherNumbers, setTeacherNumbers] = useState(edition?.teachers.map((teacher) => teacher.number) ?? []);
  // the backend refuses an edition without teachers, so say it as soon as the last one is removed
  const noTeacherLeft = edition !== null && teacherNumbers.length === 0;

  const submit = () => {
    if (noTeacherLeft) return;
    onBusy(true);
    void feedback.submit(async () => {
      try {
        const saved = await updateSubject(subject.id, {
          name: name.trim(), ects, weeklySessions, ...(edition ? { teacherNumbers } : {}),
        });
        onSaved(saved);
      } finally {
        onBusy(false);
      }
    });
  };

  return (
    <form className="sm-subject-form" noValidate onSubmit={(event) => { event.preventDefault(); submit(); }}>
      <div className="sm-subject-form__top">
        <TextField containerClassName="sm-subject-form__name" label={t('fields.name')} value={name} disabled={feedback.busy}
          error={feedback.fieldError('name')} onChange={(event) => setName(event.target.value)} />
        <TextField label={t('subjects.code')} value={subject.code} disabled />
        <NumberStepper label={t('subjects.ects')} value={ects} min={1} max={60} disabled={feedback.busy}
          error={feedback.fieldError('ects')} onValueChange={setEcts} />
      </div>
      <TextField label={t('subjects.category')} value={subject.category.name} disabled />

      <SubjectWeeklyPlan value={weeklySessions} onChange={setWeeklySessions} error={feedback.fieldError('weeklySessions')}
        disabled={feedback.busy} />

      {edition ? (
        <>
          {teachers.error !== undefined && <Banner tone="warning">{t('subjects.loadFailed')}</Banner>}
          <SubjectTeachers label={t('subjects.editionTeachers', { year: `${edition.academicYear}/${edition.academicYear + 1}` })}
            teachers={teachers.data ?? edition.teachers} value={teacherNumbers} onChange={setTeacherNumbers}
            error={noTeacherLeft ? t('subjects.keepOneTeacher') : feedback.fieldError('teachers')} disabled={feedback.busy} />
          <SectionTeachers edition={edition} disabled={feedback.busy} />
        </>
      ) : (
        <Banner tone="info">{t('subjects.noEditionThisYear')}</Banner>
      )}

      {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}

      <div className="sm-subject-form__actions">
        <Button variant="secondary" type="button" onClick={onClose} disabled={feedback.busy}>{t('common.cancel')}</Button>
        <Button type="submit" loading={feedback.busy}>{t('common.save')}</Button>
      </div>
    </form>
  );
}
