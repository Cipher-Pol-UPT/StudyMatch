import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getAcademicYears } from '../../api/academicYears';
import { getMySubjectEditions } from '../../api/studentDirectory';
import { getTutorApplications, type SubjectTutorApplicationData } from '../../api/tutorApplications';
import type { SubjectData } from '../../types/subjects';

export interface SubjectApplications { subject: SubjectData; applications: SubjectTutorApplicationData[] }

// the subjects you teach this academic year, each with its Pending applications (#527). The backend only lists them per
// subject, so it's one request each
export async function getPendingBySubject(): Promise<SubjectApplications[]> {
  const [editions, years] = await Promise.all([getMySubjectEditions(), getAcademicYears()]);
  const subjects = editions.filter(edition => edition.academicYear === years[0]?.startYear).map(edition => edition.subject);
  return Promise.all(subjects.map(async subject => ({ subject, applications: await getTutorApplications(subject.id) })));
}

// those subjects' approved and rejected applications together, the newest decision first (#666)
export async function getDecidedBySubject(subjects: SubjectData[]): Promise<SubjectApplications[]> {
  return Promise.all(subjects.map(async subject => {
    const [approved, rejected] = await Promise.all([
      getTutorApplications(subject.id, 'APPROVED'), getTutorApplications(subject.id, 'REJECTED'),
    ]);
    const applications = [...approved, ...rejected].sort((a, b) => (b.decidedAt ?? '').localeCompare(a.decidedAt ?? ''));
    return { subject, applications };
  }));
}

export interface TutorApplicationsPending {
  count: number;
  // what the applications page already loaded, and what's left after each decision
  set: (count: number) => void;
}

// outside a layout (a page on its own in a test) there's no count to keep
const NONE: TutorApplicationsPending = { count: 0, set: () => undefined };
export const TutorApplicationsPendingContext = createContext<TutorApplicationsPending>(NONE);
export const useTutorApplicationsPending = () => useContext(TutorApplicationsPendingContext);

// how many applications are waiting across your subjects, for the side menu's Tutor applications item (#527). Asked
// once when the layout opens; the applications page keeps it current. Off for the roles that decide none
export function useTutorApplicationsPendingCount(enabled: boolean): TutorApplicationsPending {
  const [count, setCount] = useState(0);
  const refresh = useCallback(() => {
    if (!enabled) return;
    // anything but a list (a fake backend in a test) counts as none
    getPendingBySubject().then(
      subjects => setCount(Array.isArray(subjects) ? subjects.reduce((sum, item) => sum + (Array.isArray(item.applications) ? item.applications.length : 0), 0) : 0),
      () => undefined,
    );
  }, [enabled]);
  useEffect(refresh, [refresh]);
  return { count: enabled ? count : 0, set: setCount };
}
