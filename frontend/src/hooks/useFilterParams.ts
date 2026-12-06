import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';

// how long the search waits after the last key before it asks again
const TYPING_PAUSE = 300;

// filters kept in the address that apply as soon as they change, without an Apply button (#536): a choice right away,
// the typed search once typing stops (or on Enter). Any change goes back to the first page
export function useFilterParams() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(() => params.get('search') ?? '');

  const setFilter = useCallback((key: string, value: string) => setParams((current) => {
    const next = new URLSearchParams(current);
    // a new filter starts again from the first page
    if (key !== 'page') next.delete('page');
    if (value.trim()) next.set(key, value.trim());
    else next.delete(key);
    return next;
  }, { replace: true }), [setParams]);

  const applied = params.get('search') ?? '';
  // the address changed from outside, like the side menu's link to the same page: the field follows it, so the old
  // search isn't put back once the pause is over
  const [seen, setSeen] = useState(applied);
  if (applied !== seen) {
    setSeen(applied);
    if (search.trim() !== applied) setSearch(applied);
  }
  useEffect(() => {
    if (search.trim() === applied) return undefined;
    const wait = setTimeout(() => setFilter('search', search), TYPING_PAUSE);
    return () => clearTimeout(wait);
  }, [search, applied, setFilter]);

  // Enter doesn't wait for the pause
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFilter('search', search);
  };
  const clear = () => {
    setSearch('');
    setParams({}, { replace: true });
  };

  return { params, setFilter, search, setSearch, submit, clear };
}
