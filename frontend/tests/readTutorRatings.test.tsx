import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { TutorRatingList } from '../src/pages/profile/TutorRatingList';
import { ProfileView, StudyMatchProvider, type StudentProfile } from '../src/studymatch-ui';

const mocks = vi.hoisted(() => ({ getTutorRatings: vi.fn() }));
vi.mock('../src/api/tutorRatings', () => ({ getTutorRatings: mocks.getTutorRatings }));

// two subjects called Programming I (ids 1 and 4), from two degrees
const RATINGS = [
  { subject: 'Programming I', subjectId: 1, stars: 5, comment: 'Clear explanations.', ratedAt: '2026-12-02T18:00:00' },
  { subject: 'Databases', subjectId: 2, stars: 2, comment: 'Too fast.', ratedAt: '2026-12-01T18:00:00' },
  { subject: 'Programming I', subjectId: 4, stars: 3, comment: 'Other degree.', ratedAt: '2026-11-25T18:00:00' },
  { subject: 'Programming I', subjectId: 1, stars: 4, comment: null, ratedAt: '2026-11-20T18:00:00' },
];

const profile: StudentProfile = {
  name: 'Diogo Student', studentNumber: '50003', skills: [], interests: [], languages: [],
  tutorBadges: [{ subject: 'Programming I', subjectId: 1, rating: 4.5, ratings: 2 }, { subject: 'Algorithms', subjectId: 3 }],
};

function renderList(subjectId: number) {
  render(<StudyMatchProvider><TutorRatingList number="50003" subjectId={subjectId} /></StudyMatchProvider>);
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  mocks.getTutorRatings.mockResolvedValue(RATINGS);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('read a tutor\'s ratings', () => {
  it("lists that subject's ratings newest first, with the comment or saying there's none", async () => {
    renderList(1);

    const items = within(await screen.findByRole('region', { name: 'Ratings' })).getAllByRole('listitem');
    expect(mocks.getTutorRatings).toHaveBeenCalledWith('50003');
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText('Clear explanations.')).toBeTruthy();
    expect(within(items[0]).getByRole('img', { name: /^5 stars/ })).toBeTruthy();
    expect(within(items[1]).getByRole('img', { name: /^4 stars/ })).toBeTruthy();
    expect(within(items[1]).getByText('No comment')).toBeTruthy();
    expect(screen.queryByText('Too fast.')).toBeNull();
    // the other Programming I has the same name but isn't this one
    expect(screen.queryByText('Other degree.')).toBeNull();
  });

  it('says so when the subject has no ratings', async () => {
    renderList(3);

    expect(await screen.findByText('No comments yet.')).toBeTruthy();
  });

  it("the backend's error shows with Try again", async () => {
    mocks.getTutorRatings.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(RATINGS);
    renderList(1);

    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Clear explanations.')).toBeTruthy();
  });

  it('the tutor badge opens them under the average, and a badge with no ratings asks for none', async () => {
    render(
      <StudyMatchProvider>
        <ProfileView profile={profile} renderTutorRatings={subjectId => <TutorRatingList number="50003" subjectId={subjectId} />} />
      </StudyMatchProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Programming I/ }));
    const dialog = within(screen.getByRole('dialog'));
    expect(await dialog.findByText('Clear explanations.')).toBeTruthy();
    fireEvent.click(dialog.getByRole('button', { name: 'Close' }));
    mocks.getTutorRatings.mockClear();

    fireEvent.click(screen.getByRole('button', { name: /Algorithms/ }));
    expect(within(screen.getByRole('dialog')).getByText(/No ratings yet/)).toBeTruthy();
    expect(mocks.getTutorRatings).not.toHaveBeenCalled();
  });
});
