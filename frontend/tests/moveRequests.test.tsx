import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { acceptMoveRequest, getMoveOptions, getMoveRequests, rejectMoveRequest } from '../src/api/schedules';
import i18n from '../src/i18n';
import { MoveRequests } from '../src/pages/staff/MoveRequests';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { MoveOptionData, MoveRequestData } from '../src/types/schedules';

vi.mock('../src/api/schedules', () => ({
  getMoveRequests: vi.fn(),
  getMoveOptions: vi.fn(),
  acceptMoveRequest: vi.fn(),
  rejectMoveRequest: vi.fn(),
}));

const REQUEST: MoveRequestData = {
  id: 9, subjectEditionId: 7, subjectCode: 'DB', subject: 'Databases', classSection: 'T1', session: 0, teacherNumber: 5,
  teacher: 'Ana Costa', day: 'WEDNESDAY', start: '09:00', status: 'OPEN', createdAt: '2026-11-28T10:00:00',
};
const OPTIONS: MoveOptionData[] = [
  { day: 'THURSDAY', start: '14:00', end: '16:00', roomId: 3, room: 'A.101', penalty: 4 },
  { day: 'FRIDAY', start: '09:00', end: '11:00', roomId: 4, room: 'B.202', penalty: 6 },
];

function renderList(onMoved = vi.fn()) {
  render(<StudyMatchProvider><MoveRequests startYear={2026} semester={1} onMoved={onMoved} /></StudyMatchProvider>);
  return onMoved;
}

async function openRequest() {
  const row = (await screen.findByText('Ana Costa')).closest('tr') as HTMLElement;
  expect(within(row).getByText('Databases · T1')).toBeTruthy();
  expect(within(row).getByText('Wednesday 09:00')).toBeTruthy();
  fireEvent.click(within(row).getByRole('button', { name: 'Open' }));
  return screen.findByRole('dialog');
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.mocked(getMoveRequests).mockResolvedValueOnce([REQUEST]).mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.mocked(getMoveRequests).mockReset();
  vi.mocked(getMoveOptions).mockReset();
  vi.mocked(acceptMoveRequest).mockReset();
  vi.mocked(rejectMoveRequest).mockReset();
});

describe('move a class (staff)', () => {
  it('says so when there are no requests', async () => {
    vi.mocked(getMoveRequests).mockReset().mockResolvedValue([]);
    renderList();

    expect(await screen.findByText('No move requests')).toBeTruthy();
  });

  it('shows the options, lowest penalty first, and moves the class to the one picked after asking', async () => {
    vi.mocked(getMoveOptions).mockResolvedValue(OPTIONS);
    vi.mocked(acceptMoveRequest).mockResolvedValue({ ...REQUEST, status: 'ACCEPTED' });
    const onMoved = renderList();

    const dialog = await openRequest();
    expect(within(dialog).getByText('Ana Costa can no longer give it on Wednesday at 09:00.')).toBeTruthy();
    const options = within(dialog).getAllByRole('listitem').filter(item => item.textContent?.includes('Move here'));
    expect(options.map(item => item.textContent)).toEqual([
      expect.stringContaining('Thursday 14:00 – 16:00 · A.101'), expect.stringContaining('Friday 09:00 – 11:00 · B.202'),
    ]);
    fireEvent.click(within(options[1]).getByRole('button', { name: 'Move here' }));

    const confirm = await screen.findByRole('dialog', { name: 'Move this class?' });
    expect(within(confirm).getByText(/Databases · T1 moves to Friday 09:00 – 11:00 in B\.202/)).toBeTruthy();
    fireEvent.click(within(confirm).getByRole('button', { name: 'Move' }));

    expect(await screen.findByText('Class moved.')).toBeTruthy();
    expect(acceptMoveRequest).toHaveBeenCalledWith(2026, 1, 9, { day: 'FRIDAY', start: '09:00', roomId: 4 });
    expect(onMoved).toHaveBeenCalled();
    expect(await screen.findByText('No move requests')).toBeTruthy();
  });

  it('with no options says so, and Reject keeps the class where it is', async () => {
    vi.mocked(getMoveOptions).mockResolvedValue([]);
    vi.mocked(rejectMoveRequest).mockResolvedValue({ ...REQUEST, status: 'REJECTED' });
    const onMoved = renderList();

    const dialog = await openRequest();
    expect(await within(dialog).findByText(/Nothing fits without moving another class/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));

    expect(await screen.findByText('Request rejected. The class stays where it is.')).toBeTruthy();
    expect(rejectMoveRequest).toHaveBeenCalledWith(2026, 1, 9);
    expect(onMoved).not.toHaveBeenCalled();
    expect(await screen.findByText('No move requests')).toBeTruthy();
  });

  it("loads the options again when the one picked doesn't fit anymore", async () => {
    vi.mocked(getMoveOptions).mockResolvedValueOnce(OPTIONS).mockResolvedValue([OPTIONS[1]]);
    vi.mocked(acceptMoveRequest).mockRejectedValue({ code: 'MOVE_OPTION_INVALID' });
    renderList();

    const dialog = await openRequest();
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Move here' })[0]);
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Move this class?' })).getByRole('button', { name: 'Move' }));

    expect(await within(dialog).findByText("That option doesn't fit anymore. Load the options again.")).toBeTruthy();
    await waitFor(() => expect(within(dialog).getAllByRole('button', { name: 'Move here' })).toHaveLength(1));
    expect(getMoveOptions).toHaveBeenCalledTimes(2);
  });

  it('an answered request can no longer be moved or rejected', async () => {
    vi.mocked(getMoveOptions).mockResolvedValue(OPTIONS);
    vi.mocked(rejectMoveRequest).mockRejectedValue({ code: 'MOVE_REQUEST_CLOSED' });
    renderList();

    const dialog = await openRequest();
    await within(dialog).findAllByRole('button', { name: 'Move here' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));

    expect(await within(dialog).findByText('This move request was already answered.')).toBeTruthy();
    expect((within(dialog).getByRole('button', { name: 'Reject' }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(dialog).getAllByRole('button', { name: 'Move here' }).every(button => (button as HTMLButtonElement).disabled)).toBe(true);
  });
});
