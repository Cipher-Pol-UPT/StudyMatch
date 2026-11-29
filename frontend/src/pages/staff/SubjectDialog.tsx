import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getAcademicYears } from '../../api/academicYears';
import { getCategories } from '../../api/categories';
import { getDegrees } from '../../api/degrees';
import { isBackendError } from '../../api/errors';
import { getSubject, registerEdition, registerSubject } from '../../api/subjects';
import { getTeachers } from '../../api/timetables';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Banner, Button, Dialog, IconButton, NumberStepper, Segmented, Select, TagInput, TextField, useFormFeedback } from '../../studymatch-ui';
import type { SubjectData, SubjectRequest, WeeklySession } from '../../types/subjects';
import { SubjectTeachers } from './SubjectTeachers';
import { SubjectWeeklyPlan } from './SubjectWeeklyPlan';
import '../../styles/subjects.css';

interface DegreeRow { degreeId: string; year: number; semester: number }

interface SubjectDialogProps {
  open: boolean;
  onClose: () => void;
  // called with the subject once it's registered (or its edition, when the code already existed)
  onRegistered: (subject: SubjectData) => void;
}

const formatYear = (startYear: number) => (startYear ? `${startYear}/${startYear + 1}` : '');

export function SubjectDialog({ open, onClose, onRegistered }: SubjectDialogProps) {
  const { t } = useTranslation();
  const degrees = useRemoteData('degrees', getDegrees);
  const categories = useRemoteData('categories', getCategories);
  const teachers = useRemoteData('teachers', getTeachers);
  const academicYears = useRemoteData('academic-years', getAcademicYears);
  const feedback = useFormFeedback([], {
    SUBJECT_ALREADY_IN_DEGREE: 'degrees',
    AT_LEAST_ONE_TEACHER_REQUIRED: 'teachers',
    CURRICULAR_YEAR_OUT_OF_RANGE: 'degrees',
    INVALID_SESSION_LENGTH: 'weeklySessions',
    TOO_MANY_WEEKLY_SESSIONS: 'weeklySessions',
  });

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [ects, setEcts] = useState(6);
  const [categoryId, setCategoryId] = useState('');
  const [degreeRows, setDegreeRows] = useState<DegreeRow[]>([{ degreeId: '', year: 1, semester: 1 }]);
  const [classes, setClasses] = useState<string[]>([]);
  const [teacherNumbers, setTeacherNumbers] = useState<number[]>([]);
  const [weeklySessions, setWeeklySessions] = useState<WeeklySession[]>([]);
  const [academicYear, setAcademicYear] = useState<number | null>(null);
  // set once the user tried to submit, so an empty degree shows "required" on its own row
  const [attempted, setAttempted] = useState(false);
  // the subject that already has this code, so the banner can offer its edition with its real name
  const [existing, setExisting] = useState<SubjectData | null>(null);

  // the current year comes first from the backend; Staff can pick another registered one
  const year = academicYear ?? academicYears.data?.[0]?.startYear ?? 0;
  const edition = () => ({ academicYear: year, teacherNumbers, classSections: classes });

  const changeCode = (value: string) => {
    setCode(value);
    setExisting(null);
  };

  const addDegree = () => setDegreeRows((rows) => [...rows, { degreeId: '', year: 1, semester: 1 }]);
  const removeDegree = (index: number) => setDegreeRows((rows) => rows.filter((_, i) => i !== index));
  const setDegree = (index: number, patch: Partial<DegreeRow>) =>
    setDegreeRows((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  // each row keeps its own picked degree; the other rows can't pick the same degree twice
  const availableDegrees = (index: number) => (degrees.data ?? []).filter(
    (degree) => !degreeRows.some((row, i) => i !== index && Number(row.degreeId) === degree.id),
  );
  const curricularYears = (row: DegreeRow) => degrees.data?.find((degree) => String(degree.id) === row.degreeId)?.curricularYears ?? 6;
  const yearOptions = (max: number) => Array.from({ length: max }, (_, i) => i + 1)
    .map((value) => ({ value: String(value), label: t('subjects.yearOption', { year: value }) }));

  // an empty category is null, so the backend answers VALIDATION_FAILED under the field instead of a NOT_FOUND banner
  const buildRequest = (): SubjectRequest => ({
    code: code.trim(), name: name.trim(), ects,
    categoryId: categoryId === '' ? null : Number(categoryId),
    degrees: degreeRows.map((row) => ({ degreeId: Number(row.degreeId), curricularYear: row.year, semester: row.semester })),
    edition: edition(),
    weeklySessions,
  });

  const submitSubject = () => {
    if (!year) return;
    setExisting(null);
    // a degree row without a degree is shown on that row, not silently dropped
    setAttempted(true);
    if (degreeRows.some((row) => row.degreeId === '')) return;
    void feedback.submit(async () => {
      try {
        const created = await registerSubject(buildRequest());
        onRegistered(created.subject);
      } catch (error) {
        // offer to register this year's edition of the subject that already has this code. The fetch is
        // awaited while the form is busy (the code field is disabled), so a later change can't resurrect it
        if (isBackendError(error) && error.code === 'SUBJECT_ALREADY_EXISTS' && error.params?.id != null) {
          const subjectId = Number(error.params.id);
          if (Number.isSafeInteger(subjectId) && subjectId > 0) {
            try {
              setExisting(await getSubject(subjectId));
            } catch {
              setExisting(null);
            }
          }
        }
        throw error;
      }
    });
  };

  const submitExistingEdition = () => {
    if (existing == null || !year) return;
    void feedback.submit(async () => {
      const created = await registerEdition(existing.id, edition());
      onRegistered(created.subject);
    });
  };

  const noTeachers = teachers.data !== undefined && teachers.data.length === 0;
  const loadFailed = [degrees, categories, teachers, academicYears].some((item) => item.error !== undefined);

  return (
    <Dialog open={open} onClose={onClose} dismissible={!feedback.busy} title={t('subjects.newSubject')}
      description={t('subjects.newSubjectDescription')} size="lg">
      <form className="sm-subject-form" noValidate onSubmit={(event) => { event.preventDefault(); submitSubject(); }}>
        {loadFailed && <Banner tone="warning">{t('subjects.loadFailed')}</Banner>}

        <div className="sm-subject-form__top">
          <TextField containerClassName="sm-subject-form__name" label={t('fields.name')} value={name} disabled={feedback.busy}
            error={feedback.fieldError('name')} onChange={(event) => setName(event.target.value)} />
          <TextField label={t('subjects.code')} value={code} disabled={feedback.busy}
            error={feedback.fieldError('code')} onChange={(event) => changeCode(event.target.value)} />
          <NumberStepper label={t('subjects.ects')} value={ects} min={1} max={60} disabled={feedback.busy}
            error={feedback.fieldError('ects')} onValueChange={setEcts} />
        </div>

        <Select label={t('subjects.category')} value={categoryId} disabled={feedback.busy}
          error={feedback.fieldError('categoryId')} onChange={(event) => setCategoryId(event.target.value)}
          options={(categories.data ?? []).map((category) => ({ value: String(category.id), label: category.name }))}
          placeholder={t('subjects.chooseCategory')} />

        <section className="sm-subject-degrees">
          <p className="sm-subject-degrees__title">{t('subjects.degrees')}</p>
          <p className="sm-subject-degrees__hint">{t('subjects.degreesHint')}</p>
          {feedback.fieldError('degrees') && <p role="alert" className="sm-subject-degrees__error">{feedback.fieldError('degrees')}</p>}
          {degreeRows.map((row, index) => (
            <div key={index} className="sm-subject-degrees__row">
              <Select label={t('subjects.degree')} value={row.degreeId} disabled={feedback.busy}
                error={attempted && row.degreeId === '' ? t('validation.NOT_BLANK') : undefined}
                onChange={(event) => {
                  const degreeId = event.target.value;
                  const max = degrees.data?.find((degree) => String(degree.id) === degreeId)?.curricularYears ?? 6;
                  setDegree(index, { degreeId, year: Math.min(row.year, max) });
                }}
                options={availableDegrees(index).map((degree) => ({ value: String(degree.id), label: degree.name }))}
                placeholder={t('subjects.chooseDegree')} />
              <Select label={t('subjects.year')} value={String(row.year)} disabled={feedback.busy}
                onChange={(event) => setDegree(index, { year: Number(event.target.value) })}
                options={yearOptions(curricularYears(row))} />
              <Segmented label={t('subjects.semester')} size="sm" value={row.semester}
                options={[{ value: 1, label: t('subjects.firstSemester') }, { value: 2, label: t('subjects.secondSemester') }]}
                onValueChange={(value) => setDegree(index, { semester: value })} />
              <IconButton icon={Trash2} variant="ghost" size="sm" disabled={feedback.busy}
                label={t('subjects.removeDegree', { number: index + 1 })} onClick={() => removeDegree(index)} />
            </div>
          ))}
          <Button type="button" variant="tinted" size="sm" icon={Plus} disabled={feedback.busy}
            onClick={addDegree}>{t('subjects.addDegree')}</Button>
        </section>

        <div className="sm-subject-form__row">
          <Select label={t('subjects.academicYear')} value={String(year)} disabled={feedback.busy || !academicYears.data?.length}
            onChange={(event) => setAcademicYear(Number(event.target.value))}
            options={(academicYears.data ?? []).map((item) => ({ value: String(item.startYear), label: formatYear(item.startYear) }))} />
          <TagInput label={t('subjects.classes')} value={classes} onValueChange={setClasses}
            placeholder={t('subjects.classesPlaceholder')} />
        </div>

        <SubjectWeeklyPlan value={weeklySessions} onChange={setWeeklySessions} error={feedback.fieldError('weeklySessions')}
          disabled={feedback.busy} />

        <SubjectTeachers label={t('subjects.teachersHint')} teachers={teachers.data} value={teacherNumbers}
          onChange={setTeacherNumbers} error={feedback.fieldError('teachers')} disabled={feedback.busy} />

        {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}

        {existing != null && (
          <Banner tone="info" title={t('subjects.codeExistsTitle', { code: existing.code })}
            action={<Button variant="primary" size="sm" disabled={feedback.busy} onClick={submitExistingEdition}>{t('subjects.createEdition', { year: formatYear(year) })}</Button>}>
            {t('subjects.codeExistsBody', { name: existing.name })}
          </Banner>
        )}

        <div className="sm-subject-form__actions">
          <Button variant="secondary" type="button" onClick={onClose} disabled={feedback.busy}>{t('common.cancel')}</Button>
          <Button type="submit" icon={Plus} loading={feedback.busy} disabled={noTeachers || !year}>{t('subjects.registerSubject')}</Button>
        </div>
      </form>
    </Dialog>
  );
}
