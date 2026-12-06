import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { StudyRoomCalendar } from '../src/pages/studyRooms/StudyRoomCalendar';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { StudyRoomData } from '../src/types/studyRooms';

// four rooms on 14 October and one on the 15th
const room = (id: number, day: number, hour: number): StudyRoomData => ({
  id, subjectId: 1, subjectName: 'Programming I', tutorNumber: 50003, tutorName: 'Test Tutor',
  startsAt: `2026-10-${day}T${String(hour).padStart(2, '0')}:00:00`, endsAt: `2026-10-${day}T${hour + 1}:00:00`,
  description: `Room ${id}`, capacity: 5, link: null, status: 'SCHEDULED', participantCount: 0, availablePlaces: 5, open: false,
});
const rooms = [room(1, 14, 9), room(2, 14, 11), room(3, 14, 14), room(4, 14, 16), room(5, 15, 10)];

function show(selectedRoomId: number | null = null) {
  render(
    <StudyMatchProvider>
      <StudyRoomCalendar month={new Date(2026, 9, 1)} onMonthChange={vi.fn()} rooms={rooms} nextRooms={rooms}
        selectedRoomId={selectedRoomId} today={new Date(2026, 9, 5)} onSelect={vi.fn()} />
    </StudyMatchProvider>,
  );
}
const shownRooms = () => screen.queryAllByTitle(/^Room \d/).map(button => button.title.slice(0, 6));

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(cleanup);

describe('StudyRooms month view (#672)', () => {
  it('a full day shows two rooms and how many more, and opens the rest on click', () => {
    show();

    expect(shownRooms()).toEqual(['Room 1', 'Room 2', 'Room 5']);
    const more = screen.getByRole('button', { name: /^Show 2 more study rooms on .*October 14, 2026/ });
    expect(more.textContent).toBe('+2 more');
    fireEvent.click(more);

    expect(shownRooms()).toEqual(['Room 1', 'Room 2', 'Room 3', 'Room 4', 'Room 5']);
    expect(screen.queryByText(/more$/)).toBeNull();
  });

  it('a day with two rooms or fewer has no "more"', () => {
    show();

    expect(screen.getAllByText(/^\+\d+ more$/)).toHaveLength(1);
  });

  it('the picked room is never one of the hidden ones', () => {
    show(4);

    expect(shownRooms()).toContain('Room 4');
    expect(screen.queryByText('+2 more')).toBeNull();
  });
});
