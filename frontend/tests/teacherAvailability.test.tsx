import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, Link, RouterProvider, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { leaveFailed, mayLeave } from '../src/components/feedback/leaveQuestion';
import { AvailabilityPage } from '../src/pages/teacher/availability/AvailabilityPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { ClassInSlotData, UnavailableSlotData } from '../src/types/unavailability';

interface Sent { method: string; url: string; body: unknown }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

// answers the GET with what was saved, the classes with the teacher's published ones (none by default), the check
// with the classes the new slots fall on (none by default), and the PUT with what the test says (by default, what was sent)
function backend(saved: UnavailableSlotData[], onPut?: (slots: UnavailableSlotData[]) => Response, classes: ClassInSlotData[] = [],
  moves: ClassInSlotData[] = []) {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
    const method = init?.method ?? 'GET';
    const url = String(input);
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    if (url.endsWith('/unavailability/classes')) return json(classes);
    sent.push({ method, url, body });
    if (method === 'GET') return json(saved);
    if (url.endsWith('/check')) return onPut && !moves.length ? onPut(body.slots) : json(moves);
    return onPut ? onPut(body.slots) : json(body.slots);
  }));
  return sent;
}

// a menu that moves with navigate() instead of a link, like the account menu or the quick search
function MenuButton() {
  const navigate = useNavigate();
  return <button type="button" onClick={() => navigate('/calendar')}>Open the calendar</button>;
}

// a data router, like the app's, coming from the calendar to Availability, so Back goes back to it
function open() {
  const router = createMemoryRouter([
    { path: '/calendar', element: <p>Calendar page</p> },
    { path: '/availability', element: <><Link to="/calendar">Go to the calendar</Link><MenuButton /><AvailabilityPage /></> },
  ], { initialEntries: ['/calendar', '/availability'], initialIndex: 1 });
  render(<StudyMatchProvider><RouterProvider router={router} /></StudyMatchProvider>);
  return router;
}
// a class on Tuesdays, 10:00 to 11:30, in the second semester
const lesson: ClassInSlotData = {
  subjectEditionId: 10, subjectCode: 'TQ', subject: 'Test Quality', classSection: 'T1', semester: 2,
  day: 'TUESDAY', start: '10:00', end: '11:30',
};
const pressed = async (name: string) => (await slot(name)).getAttribute('aria-pressed');
const slot = (name: string) => screen.findByRole('button', { name });
// a class the new slots fall on (#661)
const moveOf = (classSection: string, start: string, end: string): ClassInSlotData => ({
  subjectEditionId: 10, subjectCode: 'SQ', subject: 'Software Quality', classSection, semester: 1, day: 'TUESDAY', start, end,
});
const puts = (sent: Sent[]) => sent.filter(call => call.method === 'PUT');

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
  it("shows the teacher's classes of both semesters on the grid, named, and marking over one still works", async () => {
    backend([], undefined, [lesson, { ...lesson, subject: 'Databases', classSection: 'P2', semester: 1, start: '11:00', end: '12:00' }]);
    open();

    const first = await screen.findByRole('button', { name: 'Tuesday, 10:00 to 10:30, your class Test Quality · T1 · Semester 2' });
    expect(first.hasAttribute('data-class')).toBe(true);
    // a half hour with a class in each semester names both
    expect(screen.getByRole('button', { name: 'Tuesday, 11:00 to 11:30, your class Test Quality · T1 · Semester 2, Databases · P2 · Semester 1' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tuesday, 11:30 to 12:00, your class Databases · P2 · Semester 1' })).toBeTruthy();
    // they end at 12:00
    expect((await slot('Tuesday, 12:00 to 12:30')).hasAttribute('data-class')).toBe(false);
    fireEvent.click(first);
    expect(first.getAttribute('aria-pressed')).toBe('true');
  });

  it('dragging with the mouse marks every slot it passes, and dragging from a marked one unmarks', async () => {
    backend([]);
    open();
    const cell = (start: string) => slot(`Monday, ${start} to ${start === '08:00' ? '08:30' : start === '08:30' ? '09:00' : '09:30'}`);

    fireEvent.pointerDown(await cell('08:00'), { pointerType: 'mouse', button: 0 });
    fireEvent.pointerEnter(await cell('08:30'), { buttons: 1 });
    fireEvent.pointerEnter(await cell('09:00'), { buttons: 1 });
    fireEvent.pointerUp(window);
    fireEvent.click(await cell('08:00'), { detail: 1 });
    expect([await pressed('Monday, 08:00 to 08:30'), await pressed('Monday, 08:30 to 09:00'), await pressed('Monday, 09:00 to 09:30')])
      .toEqual(['true', 'true', 'true']);
    // after letting go, passing over a slot does nothing
    fireEvent.pointerEnter(await slot('Monday, 09:30 to 10:00'), { buttons: 1 });
    expect(await pressed('Monday, 09:30 to 10:00')).toBe('false');

    fireEvent.pointerDown(await cell('08:30'), { pointerType: 'mouse', button: 0 });
    fireEvent.pointerEnter(await cell('09:00'), { buttons: 1 });
    fireEvent.pointerUp(window);
    expect([await pressed('Monday, 08:00 to 08:30'), await pressed('Monday, 08:30 to 09:00'), await pressed('Monday, 09:00 to 09:30')])
      .toEqual(['true', 'false', 'false']);
  });

  it('a drag let go outside the window stops at the next slot it passes, with the button up', async () => {
    backend([]);
    open();

    fireEvent.pointerDown(await slot('Monday, 08:00 to 08:30'), { pointerType: 'mouse', button: 0 });
    // no pointerup reaches the page, the mouse comes back with no button down
    fireEvent.pointerEnter(await slot('Monday, 08:30 to 09:00'), { buttons: 0 });
    fireEvent.pointerEnter(await slot('Monday, 09:00 to 09:30'), { buttons: 1 });

    expect([await pressed('Monday, 08:00 to 08:30'), await pressed('Monday, 08:30 to 09:00'), await pressed('Monday, 09:00 to 09:30')])
      .toEqual(['true', 'false', 'false']);
  });

  it('a click with no press before it still toggles, after a mouse press somewhere else', async () => {
    backend([]);
    open();

    fireEvent.pointerDown(await slot('Monday, 08:00 to 08:30'), { pointerType: 'mouse', button: 0 });
    fireEvent.pointerUp(window);
    fireEvent.click(await slot('Monday, 08:00 to 08:30'), { detail: 1 });
    // a screen reader or a switch device clicks with no pointerdown first
    fireEvent.click(await slot('Tuesday, 08:00 to 08:30'), { detail: 1 });

    expect([await pressed('Monday, 08:00 to 08:30'), await pressed('Tuesday, 08:00 to 08:30')]).toEqual(['true', 'true']);
  });

  it('the Tab stop follows the slot the mouse pressed, even when the drag ends on another one', async () => {
    backend([]);
    open();

    fireEvent.pointerDown(await slot('Wednesday, 10:00 to 10:30'), { pointerType: 'mouse', button: 0 });
    fireEvent.pointerEnter(await slot('Wednesday, 10:30 to 11:00'), { buttons: 1 });
    fireEvent.pointerUp(window);

    expect((await slot('Wednesday, 10:00 to 10:30')).tabIndex).toBe(0);
    expect((await slot('Monday, 08:00 to 08:30')).tabIndex).toBe(-1);
  });

  it('asks for the classes at the same time as the slots, not after', async () => {
    let answerSlots!: (response: Response) => void;
    const asked: string[] = [];
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async input => {
      const url = String(input);
      asked.push(url);
      if (url.endsWith('/unavailability/classes')) return json([lesson]);
      return new Promise<Response>(resolve => { answerSlots = resolve; });
    }));
    open();

    await waitFor(() => expect(asked.some(url => url.endsWith('/unavailability/classes'))).toBe(true));
    answerSlots(json([]));
    expect(await screen.findByRole('button', { name: /Tuesday, 10:00 to 10:30.*Test Quality/ })).toBeTruthy();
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

  it('asks too for a menu that navigates and for the browser\'s Back', async () => {
    backend([]);
    const router = open();
    fireEvent.click(await slot('Monday, 08:00 to 08:30'));

    fireEvent.click(screen.getByRole('button', { name: 'Open the calendar' }));
    let dialog = await screen.findByRole('dialog', { name: 'Leave without saving?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Stay' }));
    expect(await pressed('Monday, 08:00 to 08:30')).toBe('true');

    await act(() => router.navigate(-1));
    dialog = await screen.findByRole('dialog', { name: 'Leave without saving?' });
    expect(router.state.location.pathname).toBe('/availability');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Leave' }));
    expect(await screen.findByText('Calendar page')).toBeTruthy();
  });

  it('Log out asks first too: Stay keeps the session and the marks, Leave lets it go', async () => {
    backend([]);
    open();
    await slot('Monday, 08:00 to 08:30');
    // nothing changed, nothing to ask
    await expect(mayLeave()).resolves.toBe(true);

    fireEvent.click(await slot('Monday, 08:00 to 08:30'));
    let answer!: Promise<boolean>;
    act(() => { answer = mayLeave(); });
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Leave without saving?' })).getByRole('button', { name: 'Stay' }));
    await expect(answer).resolves.toBe(false);
    expect(await pressed('Monday, 08:00 to 08:30')).toBe('true');

    act(() => { answer = mayLeave(); });
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Leave without saving?' })).getByRole('button', { name: 'Leave' }));
    await expect(answer).resolves.toBe(true);
  });

  it('asks again after Leave when Log out then fails, since the marks are still there', async () => {
    backend([]);
    open();
    fireEvent.click(await slot('Monday, 08:00 to 08:30'));
    let answer!: Promise<boolean>;
    act(() => { answer = mayLeave(); });
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Leave without saving?' })).getByRole('button', { name: 'Leave' }));
    await expect(answer).resolves.toBe(true);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    act(() => { leaveFailed(); });
    fireEvent.click(screen.getByRole('link', { name: 'Go to the calendar' }));

    expect(await screen.findByRole('dialog', { name: 'Leave without saving?' })).toBeTruthy();
    expect(screen.queryByText('Calendar page')).toBeNull();
  });

  it('one answer settles Log out and Back together when both are waiting on it', async () => {
    backend([]);
    const router = open();
    fireEvent.click(await slot('Monday, 08:00 to 08:30'));

    let answer!: Promise<boolean>;
    act(() => { answer = mayLeave(); });
    await screen.findByRole('dialog', { name: 'Leave without saving?' });
    await act(() => router.navigate(-1));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Leave without saving?' })).getByRole('button', { name: 'Leave' }));

    await expect(answer).resolves.toBe(true);
    expect(await screen.findByText('Calendar page')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it("Log out doesn't wait forever when the page goes away while it asks", async () => {
    backend([]);
    open();
    fireEvent.click(await slot('Monday, 08:00 to 08:30'));

    let answer!: Promise<boolean>;
    act(() => { answer = mayLeave(); });
    await screen.findByRole('dialog', { name: 'Leave without saving?' });
    cleanup();

    // nothing is left to lose, so Log out goes on, and the next one doesn't ask
    await expect(answer).resolves.toBe(true);
    await expect(mayLeave()).resolves.toBe(true);
  });

  it("doesn't ask while saving, so leaving then doesn't hide the save", async () => {
    let answerPut: ((response: Response) => void) | undefined;
    // the check finds no class, and the PUT waits until the test answers it
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      if (init?.method === 'PUT') return new Promise<Response>(resolve => { answerPut = resolve; });
      if (url.endsWith('/check') || url.endsWith('/unavailability/classes')) return json([]);
      return json([]);
    }));
    open();
    fireEvent.click(await slot('Monday, 08:00 to 08:30'));
    fireEvent.click(screen.getByRole('button', { name: 'Save availability' }));
    await waitFor(() => expect(answerPut).toBeDefined());

    fireEvent.click(screen.getByRole('link', { name: 'Go to the calendar' }));
    expect(await screen.findByText('Calendar page')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    answerPut?.(json([{ day: 'MONDAY', start: '08:00' }]));
  });

  it('leaves straight away with nothing changed', async () => {
    backend([]);
    open();
    await slot('Monday, 08:00 to 08:30');

    fireEvent.click(screen.getByRole('link', { name: 'Go to the calendar' }));
    expect(await screen.findByText('Calendar page')).toBeTruthy();
  });

  it('saves straight away when the new slots fall on no class, after checking them', async () => {
    const sent = backend([]);
    open();
    fireEvent.click(await slot('Monday, 08:00 to 08:30'));
    fireEvent.click(screen.getByRole('button', { name: 'Save availability' }));

    expect(await screen.findByText('Availability saved.')).toBeTruthy();
    expect(sent.find(call => call.url.endsWith('/check'))?.body).toEqual({ slots: [{ day: 'MONDAY', start: '08:00' }] });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('lists the classes the new slots fall on and saves only after the teacher confirms', async () => {
    const sent = backend([], undefined, [], [moveOf('T1', '10:00', '11:00'), moveOf('P2', '10:30', '12:00')]);
    open();
    fireEvent.click(await slot('Tuesday, 10:30 to 11:00'));
    fireEvent.click(screen.getByRole('button', { name: 'Save availability' }));

    const dialog = await screen.findByRole('dialog', { name: 'Move these 2 classes?' });
    const classes = within(within(dialog).getByRole('list', { name: 'Classes Staff will be asked to move' })).getAllByRole('listitem');
    expect(classes.map(item => item.textContent)).toEqual([
      'Software Quality · T1Tuesday, 10:00 to 11:00', 'Software Quality · P2Tuesday, 10:30 to 12:00',
    ]);
    expect(puts(sent)).toHaveLength(0);

    fireEvent.click(within(dialog).getByRole('button', { name: 'Save and ask to move' }));
    expect(await screen.findByText('Availability saved. Staff were asked to move the classes in the times you marked.')).toBeTruthy();
    expect(puts(sent)[0].body).toEqual({ slots: [{ day: 'TUESDAY', start: '10:30' }] });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks about one class in the singular, and the toast gives no count', async () => {
    backend([], undefined, [], [moveOf('T1', '10:00', '11:00')]);
    open();
    fireEvent.click(await slot('Tuesday, 10:00 to 10:30'));
    fireEvent.click(screen.getByRole('button', { name: 'Save availability' }));

    const dialog = await screen.findByRole('dialog', { name: 'Move this class?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save and ask to move' }));
    expect(await screen.findByText('Availability saved. Staff were asked to move the classes in the times you marked.')).toBeTruthy();
  });

  it('cancelling the confirmation saves nothing and keeps the marks to change', async () => {
    const sent = backend([], undefined, [], [moveOf('T1', '10:00', '11:00')]);
    open();
    fireEvent.click(await slot('Tuesday, 10:00 to 10:30'));
    fireEvent.click(screen.getByRole('button', { name: 'Save availability' }));

    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(puts(sent)).toHaveLength(0);
    expect((await slot('Tuesday, 10:00 to 10:30')).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Save availability' })).toBeTruthy();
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
