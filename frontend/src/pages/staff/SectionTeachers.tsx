import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isBackendError } from '../../api/errors';
import { assignSectionTeacher } from '../../api/subjects';
import { Badge, Select, useToast } from '../../studymatch-ui';
import type { CurrentEditionData, SectionTeacherData } from '../../types/subjects';

interface SectionTeachersProps {
  edition: CurrentEditionData;
  disabled?: boolean;
}

// teacher of a class section (#341): each class of this year's edition with a select of the edition's saved teachers.
// A pick is saved straight away, so a class can move to another teacher before the old one is removed
export function SectionTeachers({ edition, disabled }: SectionTeachersProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [sections, setSections] = useState<SectionTeacherData[]>(edition.sectionTeachers);
  const [saving, setSaving] = useState<string>();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const options = edition.teachers.map((teacher) => ({ value: String(teacher.number), label: teacher.name }));

  const pick = async (classSection: string, teacherNumber: number) => {
    setSaving(classSection);
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([code]) => code !== classSection)));
    try {
      const saved = await assignSectionTeacher(edition.id, classSection, teacherNumber);
      setSections(saved.sectionTeachers);
      const teacher = saved.sectionTeachers.find((section) => section.classSection === classSection)?.teacher;
      toast.success(t('subjects.sections.saved', { classSection, name: teacher?.name ?? '' }));
    } catch (error) {
      const message = isBackendError(error) ? t(`errors.${error.code}`, error.params ?? {}) : t('common.unexpectedError');
      setErrors((current) => ({ ...current, [classSection]: message }));
    } finally {
      setSaving(undefined);
    }
  };

  return (
    <section className="sm-subject-teachers" aria-labelledby="section-teachers-title">
      <p id="section-teachers-title" className="sm-subject-teachers__label">{t('subjects.sections.title')}</p>
      <p className="sm-subject-degrees__hint">{t('subjects.sections.hint')}</p>
      {sections.length === 0 && <p className="sm-subject-degrees__hint">{t('subjects.sections.none')}</p>}
      {sections.map(({ classSection, teacher }) => (
        <div key={classSection} className="sm-section-teacher">
          <div className="sm-section-teacher__name">
            <strong>{classSection}</strong>
            {!teacher && <Badge tone="neutral">{t('subjects.sections.missing')}</Badge>}
          </div>
          <Select label={t('subjects.sections.teacherOf', { classSection })} value={teacher ? String(teacher.number) : ''}
            placeholder={t('subjects.chooseTeacher')} options={options} disabled={disabled || saving !== undefined}
            error={errors[classSection]} onChange={(event) => void pick(classSection, Number(event.target.value))} />
        </div>
      ))}
    </section>
  );
}
