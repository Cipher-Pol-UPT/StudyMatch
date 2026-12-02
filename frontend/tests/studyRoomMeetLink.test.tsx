import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { StudyRoomPreview } from '../src/pages/studyRooms/StudyRoomPreview';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { StudyRoomData } from '../src/types/studyRooms';

const LINK = 'https://meet.google.com/abc-defg-hij';
const TUTOR = 50001;
const STUDENT = 50002;
// the backend sends the link only to the tutor and to students who joined
const room = (link: string | null): StudyRoomData => ({
  id: 4, subjectId: 3, subjectName: 'Programming I', tutorNumber: TUTOR, tutorName: 'Ana Silva',
  startsAt: '2099-05-10T14:00:00', endsAt: '2099-05-10T15:30:00', description: 'Loops', capacity: 6, link,
  status: 'SCHEDULED', participantCount: 2, availablePlaces: 4,
});

function preview(data: StudyRoomData, student: number, timing: { started?: boolean; ended?: boolean } = {}) {
  render(<StudyMatchProvider><StudyRoomPreview room={data} studentNumber={student} onToggleMembership={vi.fn()} {...timing} /></StudyMatchProvider>);
}

// the start in the page's language, as the card writes it
const START = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit' }).format(new Date('2099-05-10T14:00:00'));
const meetLink = () => screen.queryByRole('link', { name: i18n.t('rooms.joinMeet') });
const opensAt = () => screen.queryByRole('button', { name: i18n.t('rooms.meetOpens', { time: START }) });

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(cleanup);

describe('the Meet link in a StudyRoom', () => {
  it('opens the call in a new tab for a joined student once it started', () => {
    preview(room(LINK), STUDENT, { started: true });

    const link = meetLink();
    expect(link?.getAttribute('href')).toBe(LINK);
    expect(link?.getAttribute('target')).toBe('_blank');
  });

  it('says when it opens before the start, for the host and for a joined student, next to Leave', () => {
    preview(room(LINK), TUTOR);
    expect((opensAt() as HTMLButtonElement).disabled).toBe(true);
    expect(meetLink()).toBeNull();
    cleanup();

    preview(room(LINK), STUDENT);
    expect((opensAt() as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('button', { name: i18n.t('rooms.leave') })).toBeTruthy();
  });

  it('shows nothing to a student who did not join', () => {
    preview(room(null), STUDENT, { started: true });

    expect(meetLink()).toBeNull();
    expect(opensAt()).toBeNull();
  });

  it('goes once the room ended', () => {
    preview(room(LINK), TUTOR, { started: true, ended: true });

    expect(meetLink()).toBeNull();
  });
});
