import { ClipboardList } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useStudentFormatting } from '../../../hooks/useStudentFormatting';
import { Card, EmptyState, Table, type TableColumn } from '../../../studymatch-ui';
import type { MyEditionGradesData, MyGradeData } from '../../../types/myGrades';
import './grades.css';

// one edition's grades, on a subject's page (#426) and for each subject of All my grades (#427): each assignment
// with your grade, then the final grade or why there's none yet
export function GradesTable({ edition }: { edition: MyEditionGradesData }) {
  const { t } = useTranslation();
  const format = useStudentFormatting();
  const columns: TableColumn<MyGradeData>[] = [
    { key: 'name', header: t('myGrades.assignment') },
    { key: 'type', header: t('myGrades.type'), render: row => t(`assignmentTypes.${row.type}`) },
    { key: 'date', header: t('myGrades.date'), render: row => format.date(row.date) },
    { key: 'weight', header: t('myGrades.weight'), align: 'right', render: row => `${row.weight}%` },
    {
      key: 'grade', header: t('myGrades.grade'), align: 'right',
      render: row => row.grade === null ? <span className="sm-muted">{t('myGrades.notGraded')}</span> : format.grade(row.grade),
    },
  ];
  return (
    <Card padding="none" className="my-grades__card">
      <Table plain label={t('myGrades.ofSubject', { subject: edition.subject.subjectName })} columns={columns} rows={edition.assignments}
        rowKey={row => row.id}
        empty={<EmptyState icon={ClipboardList} title={t('myGrades.noAssignments')} body={t('myGrades.noAssignmentsBody')} />} />
      <FinalGrade edition={edition} />
    </Card>
  );
}

function FinalGrade({ edition }: { edition: MyEditionGradesData }) {
  const { t } = useTranslation();
  const format = useStudentFormatting();
  const { finalGrade } = edition.subject;
  const note = finalGrade !== null ? null
    : !edition.weightsComplete ? t('myGrades.weightsIncomplete')
    : edition.assignments.length > 0 ? t('myGrades.notAllGraded') : null;
  return (
    <div className="my-grades__final">
      <span>{t('directory.finalGrade')}</span>
      <strong>{finalGrade === null ? '—' : format.grade(finalGrade)}</strong>
      {note && <p className="sm-caption">{note}</p>}
    </div>
  );
}
