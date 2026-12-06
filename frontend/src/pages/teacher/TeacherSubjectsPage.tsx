import { BookOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { getMySubjectEditions } from '../../api/studentDirectory';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { EmptyState } from '../../studymatch-ui';
import type { SubjectEditionData } from '../../types/studentDirectory';
import type { SubjectTab } from './subjectTabs';
import '../../styles/studentDirectory.css';

// the editions by academic year, the newest year first, each year's subjects by name
function years(editions: SubjectEditionData[]): [number, SubjectEditionData[]][] {
  const byYear = new Map<number, SubjectEditionData[]>();
  editions.forEach(edition => byYear.set(edition.academicYear, [...(byYear.get(edition.academicYear) ?? []), edition]));
  return [...byYear.entries()]
    .sort(([a], [b]) => b - a)
    .map(([year, inYear]) => [year, [...inYear].sort((a, b) => a.subject.name.localeCompare(b.subject.name))]);
}

// Students, Assignments and Grades all start here, each card opens that tab of the subject
export function TeacherSubjectsPage({ tab }: { tab: SubjectTab }) {
  const { t } = useTranslation();
  const editions = useRemoteData('my-subject-editions', getMySubjectEditions);

  if (editions.loading || editions.error !== undefined) {
    return <DataLoadState error={editions.error} retry={editions.retry} />;
  }

  return (
    <div className="role-page directory-page">
      <header>
        <h1 className="sm-h2">{t(`workspace.sections.${tab}`)}</h1>
        <p className="sm-caption">{t(`subjectTabs.choose.${tab}`)}</p>
      </header>
      {editions.data?.length === 0 ? (
        <EmptyState icon={BookOpen} title={t('directory.noSubjects')} body={t('directory.noSubjectsBody')} />
      ) : (
        // by academic year, the newest first (#672)
        years(editions.data ?? []).map(([year, inYear]) => (
          <section key={year} className="directory-year" aria-labelledby={`subjects-${year}`}>
            <h2 id={`subjects-${year}`} className="directory-year__title">{year}/{year + 1}</h2>
            <div className="role-grid">
              {inYear.map(edition => (
                <Link className="role-card" key={edition.id} to={`/subject-editions/${edition.id}/${tab}`}>
                  <BookOpen size={25} aria-hidden />
                  <h3>{edition.subject.name}</h3>
                  <p>{edition.subject.code} · {edition.subject.category.name}</p>
                  <span>{t(`subjectTabs.open.${tab}`)} →</span>
                </Link>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
