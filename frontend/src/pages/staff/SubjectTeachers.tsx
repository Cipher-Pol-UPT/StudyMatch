import { useTranslation } from 'react-i18next';
import { Banner, Chip, Select } from '../../studymatch-ui';

interface Teacher { number: number; name: string }

interface SubjectTeachersProps {
  label: string;
  // every teacher Staff can pick, undefined while loading
  teachers: Teacher[] | undefined;
  value: number[];
  onChange: (numbers: number[]) => void;
  error?: string;
  disabled?: boolean;
}

// the edition's teachers as removable chips, with a select to add another (#20, #26)
export function SubjectTeachers({ label, teachers, value, onChange, error, disabled }: SubjectTeachersProps) {
  const { t } = useTranslation();
  const available = (teachers ?? []).filter((teacher) => !value.includes(teacher.number));
  const add = (number: number) => {
    if (number && !value.includes(number)) onChange([...value, number]);
  };

  return (
    <section className="sm-subject-teachers">
      <p className="sm-subject-teachers__label">{label}</p>
      {error && <p role="alert" className="sm-subject-teachers__error">{error}</p>}
      {teachers !== undefined && teachers.length === 0 ? (
        <Banner tone="warning">{t('subjects.noTeachers')}</Banner>
      ) : (
        <>
          <div className="sm-chip-group">
            {value.map((number) => {
              const name = teachers?.find((item) => item.number === number)?.name ?? String(number);
              return (
                <Chip key={number} onRemove={() => onChange(value.filter((n) => n !== number))}
                  removeLabel={t('subjects.removeTeacher', { name })} disabled={disabled}>
                  {name}
                </Chip>
              );
            })}
          </div>
          <Select label={t('subjects.addTeacher')} value="" disabled={disabled} onChange={(event) => add(Number(event.target.value))}
            options={available.map((item) => ({ value: String(item.number), label: item.name }))}
            placeholder={t('subjects.chooseTeacher')} />
        </>
      )}
    </section>
  );
}
