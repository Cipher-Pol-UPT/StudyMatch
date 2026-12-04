import { useEffect, useState } from 'react';
import { getMyTutorSubjects } from '../../api/studyRooms';
import type { TutorSubjectData } from '../../types/studyRooms';

// empty for students who don't tutor anything (or if it can't load), which hides "New StudyRoom"
// loaded says the request settled, so the page can wait for it before picking the month to open on
export function useTutorSubjects() {
  const [subjects, setSubjects] = useState<TutorSubjectData[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    getMyTutorSubjects()
      .then((data) => alive && setSubjects(data))
      .catch(() => alive && setSubjects([]))
      .finally(() => alive && setLoaded(true));
    return () => {
      alive = false;
    };
  }, []);

  return [subjects, loaded] as const;
}
