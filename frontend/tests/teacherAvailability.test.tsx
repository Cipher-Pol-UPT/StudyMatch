import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { AvailabilityPage } from '../src/pages/teacher/availability/AvailabilityPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { CalendarEventData } from '../src/types/calendar';
import type { UnavailableSlotData } from '../src/types/unavailability';

interface Sent { method: string; body: unknown }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

// answers the GET with what was saved, the calendar with the teacher's lessons (none by default),
// and the PUT with what the test says (by default, what was sent)
function backend(saved: UnavailableSlotData[], onPut?: (slots: UnavailableSlotData[]) => Response, lessons: CalendarEventData[] = []) {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    if (String(input).includes('/calendar')) return json(lessons);
    sent.push({ method, body });
    if (method === 'GET') return json(saved);
    return onPut ? onPut(body.slots) : json(body.slots);
  }));
  return sent;
}

function open() {
  render(
    <StudyMatchProvider>
      <MemoryRouter initialEntries={['/availability']}>
        <Link to="/calendar">Go to the calendar</Link>
        <Routes>
          <Route path="/availability" element={<AvailabilityPage />} />
          <Route path="/calendar" element={<p>Calendar page</p>} />
        </Routes>
      </MemoryRouter>
    </StudyMatchProvider>,
  );
}
// a lesson on Tuesday 8 December 2026, 10:00 to 11:30
const lesson: CalendarEventData = {
  type: 'LESSON', id: 1, title: 'Test Quality', subjectEditionId: 10, subjectCode: 'TQ', subject: 'Test Quality', allDay: false,
  date: '2026-12-08', startsAt: '2026-12-08T10:00:00', endsAt: '2026-12-08T11:30:00', classSection: 'T1', room: 'B.104',
  open: null, description: null,
} as CalendarEventData;
const pressed = async (name: string) => (await slot(name)).getAttribute('aria-pressed');
const slot = (name: string) => screen.findByRole('button', { name });

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('teacher availability', () => {
  it('shows what was saved, then marks and saves the whole week in order', async () => {
    const sent = backend([{ day: 'MONDAY', start: '08:00' }]);
    open();

    expect((await slot('Monday, 08:00 to 08:30')).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('0.5 hours a week marked as unavailable')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save availability' })).toBeNull();

    fireEvent.click(await slot('Wednesday, 19:30 to 20:00'));
    fireEvent.click(await slot('Monday, 08:30 to 09:00'));
    expect(screen.getByText('1.5 hours a week marked as unavailable')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save availability' }));

    expect(await screen.findByText('Availability saved.')).toBeTruthy();
    expect(sent.find(call => call.method === 'PUT')?.body).toEqual({ slots: [
      { day: 'MONDAY', start: '08:00' }, { day: 'MONDAY', start: '08:30' }, { day: 'WEDNESDAY', start: '19:30' },
    ] });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save availability' })).toBeNull());
  });

  it('Cancel puts back what was saved, and unmarking every slot clears them', async () => {
    const sent = backend([{ day: 'FRIDAY', start: '12:00' }]);
    open();

    fireEvent.click(await slot('Tuesday, 10:00 to 10:30'));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect((await slot('Tuesday, 10:00 to 10:30')).getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(await slot('Friday, 12:00 to 12:30'));
    expect(screen.getByText('Available all week')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save availability' }));
    await waitFor(() => expect(sent.find(call => call.method === 'PUT')?.body).toEqual({ slots: [] }));
  });

  it('works with the keyboard: one stop in the grid, arrows to move, Space to mark', async () => {
    backend([]);
    open();
    const first = await slot('Monday, 08:00 to 08:30');
    expect(first.tabIndex).toBe(0);
    first.focus();

    fireEvent.keyDown(first, { key: 'ArrowDown' });
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowRight' });
    const reached = document.activeElement as HTMLButtonElement;
    expect(reached.getAttribute('aria-label')).toBe('Tuesday, 08:30 to 09:00');
    expect(reached.tabIndex).toBe(0);
    expect(first.tabIndex).toBe(-1);

    fireEvent.click(reached);
    expect(reached.getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(reached, { key: 'End' });
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Tuesday, 19:30 to 20:00');
  });

  it("shows the backend's error in a banner and keeps the marks", async () => {
    backend([], () => json({ code: 'NO_CURRENT_ACADEMIC_YEAR' }, 409));
    open();
    fireEvent.click(await slot('Thursday, 14:00 to 14:30'));
    fireEvent.click(screen.getByRole('button', { name: 'Save availability' }));

    expect(await screen.findByText("There's no academic year yet. Staff has to start one first.")).toBeTruthy();
    expect((await slot('Thursday, 14:00 to 14:30')).getAttribute('aria-pressed')).toBe('true');
  });
  it("shows the teacher's classes on the grid, named, and marking over one still works", async () => {
    backend([], undefined, [lesson]);
    open();

    const first = await screen.findByRole('button', { name: 'Tuesday, 10:00 to 10:30, your class Test Quality · T1' });
    expect(first.hasAttribute('data-class')).toBe(true);
    expect(screen.getByRole('button', { name: 'Tuesday, 11:00 to 11:30, your class Test Quality · T1' })).toBeTruthy();
    // it ends at 11:30
    expect((await slot('Tuesday, 11:30 to 12:00')).hasAttribute('data-class')).toBe(false);
    fireEvent.click(first);
    expect(first.getAttribute('aria-pressed')).toBe('true');
  });

  it('dragging with the mouse marks every slot it passes, and dragging from a marked one unmarks', async () => {
    backend([]);
    open();
    const cell = (start: string) => slot(`Monday, ${start} to ${start === '08:00' ? '08:30' : start === '08:30' ? '09:00' : '09:30'}`);

    fireEvent.pointerDown(await cell('08:00'), { pointerType: 'mouse', button: 0 });
    fireEvent.pointerEnter(await cell('08:30'));
    fireEvent.pointerEnter(await cell('09:00'));
    fireEvent.pointerUp(window);
    fireEvent.click(await cell('08:00'), { detail: 1 });
    expect([await pressed('Monday, 08:00 to 08:30'), await pressed('Monday, 08:30 to 09:00'), await pressed('Monday, 09:00 to 09:30')])
      .toEqual(['true', 'true', 'true']);
    // after letting go, passing over a slot does nothing
    fireEvent.pointerEnter(await slot('Monday, 09:30 to 10:00'));
    expect(await pressed('Monday, 09:30 to 10:00')).toBe('false');

    fireEvent.pointerDown(await cell('08:30'), { pointerType: 'mouse', button: 0 });
    fireEvent.pointerEnter(await cell('09:00'));
    fireEvent.pointerUp(window);
    expect([await pressed('Monday, 08:00 to 08:30'), await pressed('Monday, 08:30 to 09:00'), await pressed('Monday, 09:00 to 09:30')])
      .toEqual(['true', 'false', 'false']);
  });

  it("a day's name marks the whole day, and again unmarks it", async () => {
    backend([{ day: 'FRIDAY', start: '12:00' }]);
    open();

    fireEvent.click(await screen.findByRole('button', { name: 'Mark all of Friday' }));
    expect(screen.getByText('12 hours a week marked as unavailable')).toBeTruthy();
    expect(await pressed('Friday, 19:30 to 20:00')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Unmark all of Friday' }));
    expect(screen.getByText('Available all week')).toBeTruthy();
  });

  it('warns past half of the week, and still saves', async () => {
    const sent = backend([]);
    open();
    for (const day of ['Monday', 'Tuesday']) fireEvent.click(await screen.findByRole('button', { name: `Mark all of ${day}` }));
    expect(screen.queryByText(/might not fit/)).toBeNull();
    fireEvent.click(await slot('Wednesday, 08:00 to 08:30'));
    // 30 hours is exactly half, a half hour more warns
    fireEvent.click(screen.getByRole('button', { name: 'Mark all of Thursday' }));
    expect(screen.getByText("You marked 36.5 of the week's 60 hours. The timetable might not fit all your classes.")).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Save availability' }));
    await waitFor(() => expect(sent.filter(call => call.method === 'PUT')).toHaveLength(1));
  });

  it('asks before leaving with changes not saved: Stay keeps them, Leave goes', async () => {
    backend([]);
    open();
    fireEvent.click(await slot('Monday, 08:00 to 08:30'));

    fireEvent.click(screen.getByRole('link', { name: 'Go to the calendar' }));
    let dialog = await screen.findByRole('dialog', { name: 'Leave without saving?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Stay' }));
    expect(await pressed('Monday, 08:00 to 08:30')).toBe('true');
    expect(screen.queryByText('Calendar page')).toBeNull();

    fireEvent.click(screen.getByRole('link', { name: 'Go to the calendar' }));
    dialog = screen.getByRole('dialog', { name: 'Leave without saving?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Leave' }));
    expect(await screen.findByText('Calendar page')).toBeTruthy();
  });

  it('leaves straight away with nothing changed', async () => {
    backend([]);
    open();
    await slot('Monday, 08:00 to 08:30');

    fireEvent.click(screen.getByRole('link', { name: 'Go to the calendar' }));
    expect(await screen.findByText('Calendar page')).toBeTruthy();
  });

  it('says the hours in pt with a comma, and only 1 is singular', async () => {
    await i18n.changeLanguage('pt');
    const monday = (...starts: string[]) => starts.map(start => ({ day: 'MONDAY' as const, start }));
    for (const [saved, text] of [
      [monday('08:00'), '0,5 horas por semana marcadas como indisponíveis'],
      [monday('08:00', '08:30'), '1 hora por semana marcada como indisponível'],
      [monday('08:00', '08:30', '09:00'), '1,5 horas por semana marcadas como indisponíveis'],
    ] as const) {
      backend([...saved]);
      open();
      expect(await screen.findByText(text)).toBeTruthy();
      cleanup();
    }
  });
});
