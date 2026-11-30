import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { activateRoom, deactivateRoom, getRooms } from '../src/api/rooms';
import i18n from '../src/i18n';
import { StaffRoomsPage } from '../src/pages/staff/StaffRoomsPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { RoomData } from '../src/types/rooms';

vi.mock('../src/api/rooms', () => ({
  getRooms: vi.fn(),
  deactivateRoom: vi.fn(),
  activateRoom: vi.fn(),
}));

const BUILDING = 'Edifício Principal';
const lab: RoomData = { id: 1, code: 'LI4', building: BUILDING, floor: 4, type: 'LAB', capacity: 24, space: 'p4/upt0', active: true };
const classroom: RoomData = { id: 2, code: '401', building: BUILDING, floor: 4, type: 'CLASSROOM', capacity: 30, space: 'p4/s401', active: true };
const hall: RoomData = { id: 3, code: '101', building: BUILDING, floor: 1, type: 'AUDITORIUM', capacity: 120, space: 'p1/s101', active: false };
// from before the model, kept inactive
const old: RoomData = { id: 4, code: 'B.001', building: 'Building B', floor: 0, type: 'LAB', capacity: 20, space: null, active: false };

function renderPage() {
  render(<StudyMatchProvider><StaffRoomsPage /></StudyMatchProvider>);
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.mocked(getRooms).mockResolvedValue([lab, classroom, hall, old]);
});
afterEach(() => {
  cleanup();
  vi.mocked(deactivateRoom).mockReset();
  vi.mocked(activateRoom).mockReset();
});

describe('manage rooms (staff)', () => {
  it('lists the rooms by building and floor with no way to register, edit or move them', async () => {
    renderPage();

    const floor4 = await screen.findByRole('table', { name: `${BUILDING}, Floor 4` });
    expect(within(floor4).getByText('401')).toBeTruthy();
    expect(within(floor4).getByText('Lab')).toBeTruthy();
    expect(within(floor4).getByText('24')).toBeTruthy();
    expect(screen.getByRole('table', { name: `${BUILDING}, Floor 1` })).toBeTruthy();
    expect(within(screen.getByRole('table', { name: 'Building B, Floor 0' })).getByText('Not on the map')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New room' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Edit/ })).toBeNull();
    expect(screen.queryByText('Position')).toBeNull();
  });

  it('deactivates a room, which then offers Reactivate', async () => {
    vi.mocked(deactivateRoom).mockResolvedValue({ ...classroom, active: false });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Deactivate 401' }));

    expect(await screen.findByRole('button', { name: 'Reactivate 401' })).toBeTruthy();
    expect(deactivateRoom).toHaveBeenCalledWith(2);
    expect(screen.getByText('Room 401 deactivated. What already uses it keeps it.')).toBeTruthy();
  });

  it('reactivates an inactive room', async () => {
    vi.mocked(activateRoom).mockResolvedValue({ ...hall, active: true });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Reactivate 101' }));

    expect(await screen.findByRole('button', { name: 'Deactivate 101' })).toBeTruthy();
    expect(activateRoom).toHaveBeenCalledWith(3);
    expect(screen.getByText('Room 101 is active again.')).toBeTruthy();
  });

  it("a room that's gone says so and keeps its button", async () => {
    vi.mocked(activateRoom).mockRejectedValue({ code: 'NOT_FOUND' });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Reactivate 101' }));

    expect(await screen.findByText(i18n.t('errors.NOT_FOUND'))).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reactivate 101' })).toBeTruthy();
  });

  it('filters by status', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('radio', { name: 'Inactive' }));

    expect(screen.getByRole('button', { name: 'Reactivate 101' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Deactivate 401' })).toBeNull();
  });

  it('with no rooms it says they come with the campus model', async () => {
    vi.mocked(getRooms).mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText('No rooms yet')).toBeTruthy();
    expect(screen.getByText(/The rooms come with the campus model/)).toBeTruthy();
  });
});
