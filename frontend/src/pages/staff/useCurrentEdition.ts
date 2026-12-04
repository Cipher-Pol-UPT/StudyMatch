import { useState } from 'react';
import { getCurrentEditions } from '../../api/enrolments';
import { useRemoteData } from '../../hooks/useRemoteData';

export type CurrentEdition = ReturnType<typeof useCurrentEdition>;

interface Remembered { editionId: string; classSection: string }

// the last edition and class a page chose, kept in the browser; nothing when it was never saved or can't be read
function recall(key: string | undefined): Remembered {
  try {
    const saved: unknown = key ? JSON.parse(localStorage.getItem(key) ?? 'null') : null;
    if (saved && typeof saved === 'object' && 'editionId' in saved && 'classSection' in saved) {
      return { editionId: String(saved.editionId), classSection: String(saved.classSection) };
    }
  } catch {
    // a broken value is the same as none
  }
  return { editionId: '', classSection: '' };
}

// this year's editions, with the first edition and its first class picked until Staff chooses. With `remember`, the
// page opens on the last choice made there (#536); one that no longer exists falls back to the first, as before
export function useCurrentEdition(remember?: string) {
  const editions = useRemoteData('current-editions', getCurrentEditions);
  const [choice, setChoice] = useState(() => recall(remember));
  const edition = editions.data?.find(item => String(item.id) === choice.editionId) ?? editions.data?.[0];
  const section = edition?.classSections.includes(choice.classSection) ? choice.classSection : edition?.classSections[0] ?? '';

  const save = (change: Partial<Remembered>) => setChoice((previous) => {
    const next = { ...previous, ...change };
    try {
      if (remember) localStorage.setItem(remember, JSON.stringify(next));
    } catch {
      // without storage the page still works, it just opens on the first class next time
    }
    return next;
  });
  const setEditionId = (editionId: string) => save({ editionId });
  const setClassSection = (classSection: string) => save({ classSection });
  return { editions, edition, section, setEditionId, setClassSection };
}
