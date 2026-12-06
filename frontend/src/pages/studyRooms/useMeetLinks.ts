import { useEffect, useRef, useState } from 'react';
import { getMeetLinks } from '../../api/studyRooms';

// whether the server can make the Meet link (#681), asked once, the first time a StudyRoom form opens.
// undefined until it answers, false if it can't ask, since a pasted link always works
export function useMeetLinks(needed: boolean) {
  const [automatic, setAutomatic] = useState<boolean>();
  const asked = useRef(false);

  useEffect(() => {
    if (!needed || asked.current) return;
    asked.current = true;
    getMeetLinks()
      .then((data) => setAutomatic(data.automatic))
      .catch(() => setAutomatic(false));
  }, [needed]);

  return automatic;
}
