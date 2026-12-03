import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { pathOf } from '../src/pages/notifications/notificationText';
import { StudyRoomsPage } from '../src/pages/studyRooms/StudyRoomsPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { CurrentUser } from '../src/types/currentUser';

vi.mock('../src/api/studyRooms', () => ({
  getStudyRooms: vi.fn(async () => []),
  getStudyRoomSuggestions: vi.fn(() => Promise.resolve([])),
  getMyTutorSubjects: vi.fn(async () => []),
}));
vi.mock('../src/api/subjects', () => ({ getSubjects: vi.fn(async () => []) }));
vi.mock('../src/api/enrolments', () => ({ getMySubjects: vi.fn(async () => []) }));
vi.mock('../src/api/academicYears', () => ({ getAcademicYears: vi.fn(async () => [{ startYear: 2026, semesters: null }]) }));

const student: CurrentUser = {
  number: 45123, name: 'Ana Silva', institutionalEmail: '45123@studymatch.com',
  role: 'STUDENT', mustChangePassword: false, personalityTestRequired: false,
};
const pending = { roomId: 31, subjectName: 'Algorithms', tutorName: 'Tiago Costa',
  endsAt: '2026-11-25T18:00:00', closesAt: '2026-12-02T18:00:00' };
const other = { ...pending, roomId: 32, subjectName: 'Databases', tutorName: 'Leonor Faria' };
const pendingRatings = [pending, other, { ...pending, roomId: 33, tutorName: 'Expired Tutor', closesAt: '2026-11-28T18:00:00' }];

function renderPage({ error, ratingRoom, ratings = pendingRatings }: {
  error?: string; ratingRoom?: string; ratings?: typeof pendingRatings;
} = {}) {
  const fetchApi = vi.fn(async (url: string) => {
    if (url === '/api/ratings/pending') return Response.json(ratings);
    if (url === '/api/study-rooms/31/rating') {
      return error ? Response.json({ code: error }, { status: 409 }) : Response.json({ stars: 5 }, { status: 201 });
    }
    throw new Error(`Unexpected URL ${url}`);
  });
  vi.stubGlobal('fetch', fetchApi);
  render(<StudyMatchProvider>
    <StudyRoomsPage currentUser={student} initialDate={new Date(2026, 10, 29, 12)} ratingRoom={ratingRoom} />
  </StudyMatchProvider>);
  return fetchApi;
}

async function openRating() {
  fireEvent.click((await screen.findAllByRole('button', { name: 'Rate tutor' }))[0]);
  return screen.findByRole('dialog', { name: 'Rate Tiago Costa' });
}

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('rate a tutor', () => {
  it('shows no rating prompts or errors after loading an empty ratings list', async () => {
    const fetchApi = renderPage({ ratings: [] });
    expect(fetchApi).toHaveBeenCalledWith('/api/ratings/pending', expect.objectContaining({ method: 'GET' }));
    await act(async () => { await fetchApi.mock.results[0].value; });

    expect(screen.queryByRole('button', { name: 'Rate tutor' })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText(i18n.t('tutorRatings.loadFailed'))).toBeNull();
    expect(screen.queryByText(i18n.t('tutorRatings.unavailable'))).toBeNull();
  });

  it.each([
    { comment: '  Clear examples.  ', expected: 'Clear examples.' },
    { comment: '', expected: null },
  ])('posts stars with comment $expected and removes only the rated banner', async ({ comment, expected }) => {
    const fetchApi = renderPage();
    const dialog = await openRating();
    const submit = within(dialog).getByRole('button', { name: 'Submit rating' }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.click(within(dialog).getAllByRole('radio')[4]);
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: comment } });
    fireEvent.click(submit);

    expect(await screen.findByText('Your rating was submitted.')).toBeTruthy();
    expect(fetchApi).toHaveBeenCalledWith('/api/study-rooms/31/rating', expect.objectContaining({
      method: 'POST', body: JSON.stringify({ stars: 5, comment: expected }),
    }));
    expect(screen.getAllByRole('button', { name: 'Rate tutor' })).toHaveLength(1);
    expect(screen.getByText('Rate Leonor Faria')).toBeTruthy();
    expect(screen.queryByText('Rate Expired Tutor')).toBeNull();
  });

  it.each([
    'ATTENDANCE_NOT_CONFIRMED', 'RATING_WINDOW_CLOSED', 'ROOM_ALREADY_RATED',
  ])('removes the stale banner and explains %s', async error => {
    renderPage({ error });
    const dialog = await openRating();
    fireEvent.click(within(dialog).getAllByRole('radio')[0]);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit rating' }));

    expect(await screen.findByText(i18n.t(`errors.${error}`))).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Rate tutor' })).toHaveLength(1);
  });

  it('opens the notified room directly and leaves its banner after Not now', async () => {
    const path = pathOf({
      id: 1, type: 'STUDYROOM_RATING_OPEN', target: 'STUDYROOM', targetId: 31,
      params: {}, createdAt: '2026-11-25T19:00:00', read: false,
    }, 'STUDENT');
    expect(path).toBe('/study-rooms?rate=31');
    const ratingRoom = new URL(path!, 'https://studymatch.test').searchParams.get('rate')!;
    const fetchApi = renderPage({ ratingRoom });
    const dialog = await screen.findByRole('dialog', { name: 'Rate Tiago Costa' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Not now' }));

    expect(screen.getAllByRole('button', { name: 'Rate tutor' })).toHaveLength(2);
    expect(fetchApi).toHaveBeenCalledTimes(1);
  });
});
