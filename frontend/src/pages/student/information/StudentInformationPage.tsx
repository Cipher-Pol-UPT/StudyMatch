import { useTranslation } from 'react-i18next';
import { getMyRecord } from '../../../api/myGrades';
import { getMyProfile } from '../../../api/students';
import { DataLoadState } from '../../../components/feedback/DataLoadState';
import { useRemoteData } from '../../../hooks/useRemoteData';
import { useStudentFormatting } from '../../../hooks/useStudentFormatting';
import { Card, DomainStatus, ProgressBar, Table, type TableColumn } from '../../../studymatch-ui';
import type { MyRecordData } from '../../../types/myGrades';
import type { EnrolmentRecordData } from '../../../types/studentDirectory';
import type { PrivateProfileData } from '../../../types/studentProfile';
import { yearLabel } from '../subjects/yearLabel';
import '../../../styles/studentDirectory.css';
import './studentInformation.css';

// Student information (#428): the student's own academic side, laid out like Staff's student details without the
// Staff-only parts. Before the first final grade the average and the levels are empty, and say why
export function StudentInformationPage() {
  const { t } = useTranslation();
  const profile = useRemoteData('my-profile', getMyProfile);
  const record = useRemoteData('my-record', getMyRecord);
  const failed = profile.error ?? record.error;

  return (
    <div className="role-page student-information">
      <header>
        <h1 className="sm-h2">{t('studentInformation.title')}</h1>
        <p className="sm-caption">{t('studentInformation.intro')}</p>
      </header>
      {profile.loading || record.loading || failed !== undefined || !profile.data || !record.data ? (
        <DataLoadState error={failed} retry={() => { profile.retry(); record.retry(); }} />
      ) : (
        <>
          <div className="role-grid directory-record-grid">
            <Course details={profile.data.privateProfile} />
            <Average record={record.data} />
            <Levels record={record.data} />
          </div>
          <History record={record.data} />
        </>
      )}
    </div>
  );
}

function Course({ details }: { details: PrivateProfileData | null }) {
  const { t } = useTranslation();
  const format = useStudentFormatting();
  return (
    <Card title={t('studentInformation.course')}>
      <dl className="directory-details">
        <div><dt>{t('directory.degree')}</dt><dd>{details?.degree ?? '—'}</dd></div>
        <div><dt>{t('directory.year')}</dt><dd>{details ? t('studentInformation.yearOf', { year: details.curricularYear }) : '—'}</dd></div>
        <div><dt>{t('directory.attendance')}</dt><dd>{format.attendance(details?.attendance ?? null)}</dd></div>
      </dl>
      {details?.attendance === null && <p className="sm-caption student-information__note">{t('directory.attendanceNote')}</p>}
    </Card>
  );
}

function Average({ record }: { record: MyRecordData }) {
  const { t } = useTranslation();
  const format = useStudentFormatting();
  return (
    <Card title={t('directory.averageGrade')}>
      {record.averageGrade === null ? (
        <p className="sm-caption">{t('studentInformation.noAverage')}</p>
      ) : (
        <>
          <p className="student-information__average">{format.grade(Math.round(record.averageGrade * 100) / 100)}</p>
          <p className="sm-caption">{t('studentInformation.averageNote')}</p>
        </>
      )}
    </Card>
  );
}

function Levels({ record }: { record: MyRecordData }) {
  const { t } = useTranslation();
  const format = useStudentFormatting();
  return (
    <Card title={t('directory.categoryLevels')}>
      {record.categoryLevels.length === 0 ? (
        <p className="sm-caption">{t('studentInformation.noLevels')}</p>
      ) : (
        <div className="student-information__levels">
          {record.categoryLevels.map(level => (
            <ProgressBar key={level.categoryId} label={level.category} showLabel value={level.level} max={20}
              valueText={format.grade(Math.round(level.level * 100) / 100)} />
          ))}
        </div>
      )}
    </Card>
  );
}

function History({ record }: { record: MyRecordData }) {
  const { t } = useTranslation();
  const format = useStudentFormatting();
  const columns: TableColumn<EnrolmentRecordData>[] = [
    { key: 'subjectName', header: t('directory.subject'), render: row => `${row.subjectCode} · ${row.subjectName}` },
    { key: 'academicYear', header: t('directory.academicYear'), render: row => yearLabel(row.academicYear) },
    { key: 'ects', header: 'ECTS' },
    { key: 'status', header: t('studentInformation.status'), render: row => <DomainStatus status={row.status} size="sm" /> },
    { key: 'finalGrade', header: t('directory.finalGrade'), align: 'right', render: row => format.grade(row.finalGrade) },
  ];
  return (
    <Card title={t('studentInformation.history')} description={t('studentInformation.historyNote')} padding="none" className="student-information__history">
      <Table plain label={t('studentInformation.history')} columns={columns} rows={record.history}
        rowKey={row => row.subjectEditionId} empty={<p className="sm-caption student-information__empty">{t('studentInformation.noHistory')}</p>} />
    </Card>
  );
}
