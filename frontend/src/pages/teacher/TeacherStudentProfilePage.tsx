import { useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useOutletContext, useParams } from 'react-router-dom';
import { getGradeSheet } from '../../api/grades';
import { getEditionStudents, getStudentProfile } from '../../api/studentDirectory';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { useStudentFormatting } from '../../hooks/useStudentFormatting';
import { Card, ProfileView } from '../../studymatch-ui';
import type { SubjectEditionData } from '../../types/studentDirectory';
import { toProfileView } from '../profile/toProfileView';
import { useReportStudentName } from './subjectTrail';
import '../../styles/studentDirectory.css';
import { TutorRatingList } from '../profile/TutorRatingList';

export function TeacherStudentProfilePage() {
  const edition = useOutletContext<SubjectEditionData>();
  const { t } = useTranslation();
  const format = useStudentFormatting();
  const { number } = useParams();
  const id = Number(number);
  const load = useCallback(async () => {
    if (!Number.isSafeInteger(id) || id <= 0) throw { code: 'NOT_FOUND' };
    // Direct links and reloads must also check the student's enrolment.
    const query = new URLSearchParams({ search: String(id) }).toString();
    const student = (await getEditionStudents(edition.id, query)).find(row => row.number === id);
    if (!student) throw { code: 'NOT_FOUND' };
    const [profile, sheet] = await Promise.all([getStudentProfile(id), getGradeSheet(edition.id)]);
    // their grades in this edition's assignments, which the teacher gave (#670)
    return { student, profile, assignments: sheet.assignments, grades: sheet.students.find(row => row.number === id) };
  }, [edition.id, id]);
  const detail = useRemoteData(`edition:${edition.id}:student:${number}`, load);
  const data = detail.data;
  // the breadcrumb ends on the name once it's here, and goes back to nothing when the page closes (#672)
  const reportName = useReportStudentName();
  const name = data?.student.name;
  useEffect(() => {
    reportName(name);
    return () => reportName(undefined);
  }, [name, reportName]);
  const profile = data && toProfileView({
    ...data.profile,
    // Show attendance for this subject, rather than the profile's overall attendance.
    privateProfile: data.profile.privateProfile && {
      ...data.profile.privateProfile,
      attendance: data.student.attendance,
    },
  });

  return (
    <>
      {detail.loading || detail.error !== undefined ? (
        <DataLoadState error={detail.error} retry={detail.retry} />
      ) : data && profile && (
        <>
          <Card title={t('directory.subjectEvidence')}>
            <dl className="directory-details">
              <div><dt>{t('directory.class')}</dt><dd>{data.student.classSection}</dd></div>
              <div><dt>{t('directory.categoryLevel')}</dt><dd>{format.grade(data.student.categoryLevel)}</dd></div>
              <div><dt>{t('directory.subjectAttendance')}</dt><dd>{format.subjectAttendance(data.student.attendance, data.student.specialStatute)}</dd></div>
            </dl>
            <h3 className="directory-details__heading">{t('directory.grades')}</h3>
            {data.assignments.length === 0 ? <p className="sm-caption">{t('directory.noAssignments')}</p> : (
              <dl className="directory-details">
                {data.assignments.map(assignment => {
                  const grade = data.grades?.grades[assignment.id];
                  return (
                    <div key={assignment.id}>
                      <dt>{assignment.name} <span className="sm-caption">· {assignment.weight}%</span></dt>
                      <dd className={grade === undefined ? 'directory-details__none' : 'sm-num'}>{grade ?? t('directory.notGraded')}</dd>
                    </div>
                  );
                })}
                <div className="directory-details__final">
                  <dt>{t('directory.finalGrade')}</dt>
                  <dd className={data.grades?.finalGrade == null ? 'directory-details__none' : 'sm-num'}>{data.grades?.finalGrade ?? t('directory.notGraded')}</dd>
                </div>
              </dl>
            )}
          </Card>
          <ProfileView profile={profile} viewer={{ showPrivate: data.profile.privateProfile !== null, canEdit: false }}
            renderTutorRatings={subjectId => <TutorRatingList number={String(data.profile.number)} subjectId={subjectId} />} />
        </>
      )}
    </>
  );
}
