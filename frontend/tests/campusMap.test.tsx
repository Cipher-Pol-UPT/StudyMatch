import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCalendar } from '../src/api/calendar';
import { getRooms } from '../src/api/rooms';
import { getRoomTimetable } from '../src/api/timetables';
import i18n from '../src/i18n';
import { CalendarPage } from '../src/pages/calendar/CalendarPage';
import { SPACES } from '../src/pages/map/atlas/spaces';
import type { CampusSceneProps } from '../src/pages/map/CampusScene';
import { MapPage } from '../src/pages/map/MapPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { CalendarEventData } from '../src/types/calendar';
import type { RoomData } from '../src/types/rooms';

vi.mock('../src/api/rooms', () => ({ getRooms: vi.fn() }));
vi.mock('../src/api/timetables', () => ({ getRoomTimetable: vi.fn() }));
vi.mock('../src/api/calendar', () => ({ getCalendar: vi.fn() }));
vi.mock('../src/api/enrolments', () => ({ getMySubjects: async () => [] }));
// the canvas can't draw here: the mock shows what it's given and picks like a click on the model would
vi.mock('../src/pages/map/CampusScene', () => ({
  default: (props: CampusSceneProps) => (
    <div data-testid="scene" data-floor={props.floor} data-selected={props.selected} data-focus={props.focus} data-pin={props.pin} data-highlight={String(!!props.highlight)}
      data-rooms={props.rooms.map(item => `${item.id}:${item.code}:${item.type}`).join(',')}>
      <button type="button" onClick={() => props.onPick('s421')}>pick s421 on the model</button>
    </div>
  ),
}));

const room = (id: number, code: string, floor: number, extra: Partial<RoomData> = {}): RoomData =>
  ({ id, code, building: 'Edifício Principal', floor, type: 'CLASSROOM', capacity: 30, space: null, active: true, ...extra });
const ROOMS = [room(1, '401', 4, { space: 'p4/s401' }), room(2, 'B.001', 0, { type: 'LAB', capacity: 20 })];
const lesson = (startsAt: string, endsAt: string, subjectCode: string, subject: string) => ({
  lessonId: 1, subjectEditionId: 7, subjectCode, subject, classSection: 'T1', teacherNumber: null, teacher: null, roomId: 1, room: '401', startsAt, endsAt,
});
const event = (extra: Partial<CalendarEventData>): CalendarEventData => ({
  type: 'LESSON', id: 3, title: 'Databases', subjectEditionId: 7, subjectCode: 'BD', subject: 'Databases', allDay: false,
  date: '2026-11-26', startsAt: '2026-11-26T09:00:00', endsAt: '2026-11-26T11:00:00', classSection: 'T1', room: '401', ...extra,
});

const scene = () => screen.getByTestId('scene');
const list = () => screen.getByRole('heading', { name: /Spaces on floor|spaces? found|On the campus/ }).parentElement as HTMLElement;
function renderPage(nextClass = true, path = '/map') {
  render(<StudyMatchProvider><MemoryRouter initialEntries={[path]}>
    <Link to="/map?room=B.001">Open B.001</Link>
    <MapPage nextClass={nextClass} />
  </MemoryRouter></StudyMatchProvider>);
}

beforeEach(async () => {
  // a Wednesday morning
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 25, 10, 0));
  await i18n.changeLanguage('en');
  vi.mocked(getRooms).mockResolvedValue(ROOMS);
  vi.mocked(getRoomTimetable).mockResolvedValue({ weekStart: '2026-11-23', lessons: [], evaluationSessions: [] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(getCalendar).mockReset();
  vi.mocked(getRoomTimetable).mockReset();
});

describe('campus map', () => {
  it('opens the selected room from a lesson card on the calendar', async () => {
    vi.mocked(getCalendar).mockResolvedValue([event({})]);
    render(<StudyMatchProvider><MemoryRouter initialEntries={['/calendar?view=day&date=2026-11-26']}>
      <Routes>
        <Route path="/calendar" element={<CalendarPage role="STUDENT" />} />
        <Route path="/map" element={<MapPage nextClass />} />
      </Routes>
    </MemoryRouter></StudyMatchProvider>);

    fireEvent.click(await screen.findByRole('button', { name: /Databases.*Room 401/ }));
    fireEvent.click(screen.getByRole('link', { name: 'Show on the map' }));

    expect(await screen.findByRole('heading', { name: 'Room 401', level: 2 })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'F4', checked: true })).toBeTruthy();
  });

  it('opens the room from the URL on its floor, with its pin and details selected', async () => {
    renderPage(true, '/map?room=401');

    expect(await screen.findByRole('heading', { name: 'Room 401', level: 2 })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'F4', checked: true })).toBeTruthy();
    await waitFor(() => expect(scene().dataset).toMatchObject({ floor: '4', selected: 's401', focus: '1', pin: 'Room 401' }));
    expect(getRoomTimetable).toHaveBeenCalledWith(1, '2026-11-25');

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(scene().dataset.selected).toBe('');
    fireEvent.click(screen.getByRole('link', { name: 'Open B.001' }));
    expect(await screen.findByText("Room B.001 isn't on the map yet.")).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'B.001', level: 2 })).toBeTruthy();
    expect(screen.getByText('20 seats')).toBeTruthy();
  });

  it('says that an unknown room code is not on the map and keeps the campus view available', async () => {
    renderPage(true, '/map?room=Missing%20%26%201');

    expect(await screen.findByText("Room Missing & 1 isn't on the map yet.")).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Campus', checked: true })).toBeTruthy();
    expect(getRoomTimetable).not.toHaveBeenCalled();
  });

  it("the not-on-the-map banner goes once the viewer moves to another floor", async () => {
    renderPage(true, '/map?room=B.001');

    expect(await screen.findByText("Room B.001 isn't on the map yet.")).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: 'F4' }));

    expect(scene().dataset.floor).toBe('4');
    expect(screen.queryByText("Room B.001 isn't on the map yet.")).toBeNull();
  });

  it("lists a floor's spaces for the keyboard, and a search finds them on every floor", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('radio', { name: 'F4' }));

    expect(scene().dataset.floor).toBe('4');
    // its rooms are coloured by type with their code over them, the legend says which colour is which
    expect(scene().dataset.rooms).toBe('s401:401:CLASSROOM');
    expect(within(screen.getByRole('list', { name: 'Room types' })).getByText('Lab')).toBeTruthy();
    expect(within(list()).getByRole('button', { name: /Room 401.*· 401/ })).toBeTruthy();
    expect(within(list()).getByRole('button', { name: /Teachers’ lounge/ })).toBeTruthy();
    expect(within(list()).getByRole('button', { name: /Computer Lab.*Position to be confirmed/ })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Search spaces'), { target: { value: 'library' } });

    expect(within(list()).getByRole('button', { name: /Library · east entrance.*Floor 1/ })).toBeTruthy();
    expect(within(list()).getByRole('button', { name: /Library · upper gallery.*Floor 2/ })).toBeTruthy();
  });

  it('updates the search, selected space, caption and pin when the language changes', async () => {
    renderPage();
    const search = await screen.findByRole('searchbox', { name: 'Search spaces' });
    fireEvent.change(search, { target: { value: 'auditorium a' } });
    fireEvent.click(screen.getByRole('button', { name: /^Auditorium A/ }));

    expect(screen.getByRole('heading', { name: 'Auditorium A' })).toBeTruthy();
    expect(screen.getByText('Auditorium A · Selected')).toBeTruthy();
    await waitFor(() => expect(scene().dataset.pin).toBe('Auditorium A'));

    await act(() => i18n.changeLanguage('pt'));

    expect(screen.getByRole('heading', { name: 'Auditório A' })).toBeTruthy();
    expect(screen.getByText('Auditório A · Selecionado')).toBeTruthy();
    expect(scene().dataset.pin).toBe('Auditório A');
    expect(scene().dataset.selected).toBe('s101');
    expect(screen.queryByRole('button', { name: /^Auditório A/ })).toBeNull();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Pesquisar espaços' }), { target: { value: 'auditorio a' } });
    expect(screen.getByRole('button', { name: /^Auditório A/, pressed: true })).toBeTruthy();
  });

  it.each(['en', 'pt'])('has a name for every atlas space in %s without using fallback translations', language => {
    for (const { id, floor } of SPACES) {
      const key = `campusMap.spaceNames.p${floor}.${id}`;
      expect(i18n.getResource(language, 'translation', key), key).toMatch(/\S/);
    }
  });

  it("a space that is a room shows its card with what's on now and next, and the camera goes to it", async () => {
    vi.mocked(getRoomTimetable).mockResolvedValue({ weekStart: '2026-11-23', evaluationSessions: [], lessons: [
      lesson('2026-11-25T09:30:00', '2026-11-25T11:00:00', 'BD', 'Databases'),
      lesson('2026-11-26T14:00:00', '2026-11-26T15:30:00', 'SE', 'Software Engineering'),
    ] });
    renderPage();
    fireEvent.click(await screen.findByRole('radio', { name: 'F4' }));

    fireEvent.click(within(list()).getByRole('button', { name: /Room 401/ }));

    const card = screen.getByRole('heading', { name: 'Room 401', level: 2 }).closest('.campus-map__card') as HTMLElement;
    expect(within(card).getByText('Classroom')).toBeTruthy();
    expect(within(card).getByText('30 seats')).toBeTruthy();
    expect(await within(card).findByText(/^BD · Databases \(T1\), until/)).toBeTruthy();
    expect(within(card).getByText(/^SE · Software Engineering \(T1\)/)).toBeTruthy();
    expect(getRoomTimetable).toHaveBeenCalledWith(1, '2026-11-25');
    expect(scene().dataset.selected).toBe('s401');
    expect(scene().dataset.focus).toBe('1');
  });

  it('a space picked on the model opens its card with how sure the model is of it', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('radio', { name: 'F4' }));

    fireEvent.click(screen.getByRole('button', { name: 'pick s421 on the model' }));

    const card = screen.getByRole('heading', { name: 'Room 421', level: 2 }).closest('.campus-map__card') as HTMLElement;
    expect(within(card).getByText(/Computer room in the former shared space/)).toBeTruthy();
    expect(screen.getByText('Room 421 · Selected')).toBeTruthy();
    fireEvent.click(within(card).getByRole('button', { name: 'Close' }));
    expect(scene().dataset.selected).toBe('');
  });

  it("Where's my next class goes to its room on its floor", async () => {
    vi.mocked(getCalendar).mockResolvedValue([event({ startsAt: '2026-11-25T08:00:00', endsAt: '2026-11-25T09:00:00', room: 'B.001' }), event({})]);
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: "Where's my next class" }));

    expect(await screen.findByText(/^Your next class is Databases, .*, in 401 on floor 4\. It's highlighted on the map\.$/)).toBeTruthy();
    // the pin on the model and the card say it's your class, with its room and time
    expect(scene().dataset.pin).toBe('Your class · 401 · 09:00 AM');
    expect(scene().dataset.highlight).toBe('true');
    expect(screen.getByText('Your class · 401 · 09:00 AM')).toBeTruthy();
    expect(scene().dataset.floor).toBe('4');
    expect(scene().dataset.selected).toBe('s401');
    expect(scene().dataset.focus).toBe('1');
    expect(getCalendar).toHaveBeenCalledWith('2026-11-25', '2027-01-05', ['LESSON', 'EVALUATION_SESSION']);
  });

  it("Where's my next class says when there's none, or when its room isn't on the map", async () => {
    vi.mocked(getCalendar).mockResolvedValueOnce([]);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: "Where's my next class" }));
    expect(await screen.findByText('You have no classes coming up in the next six weeks.')).toBeTruthy();

    vi.mocked(getCalendar).mockResolvedValueOnce([event({ room: 'B.001' })]);
    fireEvent.click(screen.getByRole('button', { name: "Where's my next class" }));

    expect(await screen.findByText(/in B\.001, which isn't on the map yet\.$/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'B.001', level: 2 })).toBeTruthy();
    expect(screen.getByText('20 seats')).toBeTruthy();
  });

  it("a deactivated room on the model isn't coloured, but its card and Where's my next class still find it", async () => {
    vi.mocked(getRooms).mockResolvedValue([...ROOMS, room(3, '421', 4, { type: 'LAB', capacity: 24, space: 'p4/s421', active: false })]);
    renderPage();
    fireEvent.click(await screen.findByRole('radio', { name: 'F4' }));

    // only the active rooms get a colour and their code in the list
    expect(scene().dataset.rooms).toBe('s401:401:CLASSROOM');
    expect(within(list()).queryByRole('button', { name: /Room 421.*· 421/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'pick s421 on the model' }));

    const card = screen.getByRole('heading', { name: 'Room 421', level: 2 }).closest('.campus-map__card') as HTMLElement;
    expect(within(card).getByText('24 seats')).toBeTruthy();
    expect(within(card).getByText(i18n.t('campusMap.unavailable'))).toBeTruthy();
    await waitFor(() => expect(getRoomTimetable).toHaveBeenCalledWith(3, '2026-11-25'));

    // a class booked in it before it was deactivated still finds it, and it's coloured for the pin
    vi.mocked(getCalendar).mockResolvedValue([event({ room: '421' })]);
    fireEvent.click(screen.getByRole('button', { name: "Where's my next class" }));
    expect(await screen.findByText(/in 421 on floor 4\. It's highlighted on the map\.$/)).toBeTruthy();
    expect(scene().dataset.selected).toBe('s421');
    expect(scene().dataset.rooms).toBe('s401:401:CLASSROOM,s421:421:LAB');
  });

  it('with no rooms it says the map shows the spaces without them', async () => {
    vi.mocked(getRooms).mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText('No rooms are available yet, so the map shows the spaces without their rooms.')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'F4' }));
    expect(scene().dataset.rooms).toBe('');
    expect(screen.queryByRole('list', { name: 'Room types' })).toBeNull();
  });

  it('Map has its name in the menu and on the home page, in both languages', async () => {
    for (const language of ['en', 'pt']) {
      await i18n.changeLanguage(language);
      expect(i18n.exists('nav.map')).toBe(true);
      expect(i18n.exists('home.actions.map')).toBe(true);
    }
  });

  it("Staff has no classes to find, and a rooms error shows in a banner without hiding the map", async () => {
    vi.mocked(getRooms).mockRejectedValue({ code: 'ACCESS_DENIED' });
    renderPage(false);

    expect(await screen.findByText(i18n.t('errors.ACCESS_DENIED'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: "Where's my next class" })).toBeNull();
    await waitFor(() => expect(scene()).toBeTruthy());
  });
});
