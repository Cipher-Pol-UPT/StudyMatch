import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getNotifications, getUnreadNotifications, markAllNotificationsRead, markNotificationRead } from '../src/api/notifications';
import i18n from '../src/i18n';
import { NewAchievement } from '../src/pages/notifications/NewAchievement';
import { NotificationsBell } from '../src/pages/notifications/NotificationsBell';
import { NotificationsPage } from '../src/pages/notifications/NotificationsPage';
import { NotificationsProvider } from '../src/pages/notifications/NotificationsProvider';
import { pathOf } from '../src/pages/notifications/notificationText';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { Role } from '../src/types/enums';
import type { NotificationData } from '../src/types/notifications';

// tests/setup.ts mocks the api; each test gives it its answers here

const at = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60000).toISOString();
const cancelled: NotificationData = { id: 3, type: 'STUDYROOM_CANCELLED', params: { subject: 'Programming I', startsAt: '2096-12-03T14:00:00', reason: 'Tutor is sick' },
  target: 'STUDYROOM', targetId: 40, createdAt: at(5), read: false };
const group: NotificationData = { id: 2, type: 'GROUP_PUBLISHED', params: { subject: 'Databases', assignment: 'Project', number: 3 },
  target: 'ASSIGNMENT', targetId: 9, createdAt: at(120), read: false };
const unblocked: NotificationData = { id: 1, type: 'ACCOUNT_UNBLOCKED', params: {}, target: null, targetId: null, createdAt: at(60 * 24 * 3), read: true };
const achievement: NotificationData = { id: 4, type: 'ACHIEVEMENT_EARNED', params: { achievement: 'FIRST_STUDYROOM' }, target: 'ACHIEVEMENT',
  targetId: null, createdAt: at(1), read: false };
const application: NotificationData = { id: 5, type: 'TUTOR_APPLICATION_SUBMITTED', params: { subject: 'Programming I', subjectId: 2, student: 'Ana Silva', number: 50001 },
  target: 'TUTOR_APPLICATION', targetId: 11, createdAt: at(2), read: false };

const answered: NotificationData = { id: 6, type: 'TICKET_ANSWERED', params: { subject: 'My grade is missing' }, target: 'TICKET',
  targetId: 12, createdAt: at(3), read: false };
const timetable: NotificationData = { id: 7, type: 'SCHEDULE_PUBLISHED', params: { startYear: 2026, semester: 1 }, target: null,
  targetId: null, createdAt: at(4), read: false };
const moved: NotificationData = { id: 8, type: 'CLASS_MOVED', params: { subject: 'Databases', classSection: 'T1', day: 'WEDNESDAY',
  start: '14:00', room: 'B-204' }, target: 'SUBJECT_EDITION', targetId: 14, createdAt: at(5), read: false };
const lowAttendance: NotificationData = { id: 9, type: 'ATTENDANCE_WARNING', params: { subject: 'Databases', attendance: 75, minimum: 70 },
  target: 'SUBJECT_EDITION', targetId: 14, createdAt: at(6), read: false };
const belowMinimum: NotificationData = { id: 10, type: 'ATTENDANCE_BELOW_MINIMUM', params: { subject: 'Databases', attendance: 68, minimum: 70 },
  target: 'SUBJECT_EDITION', targetId: 14, createdAt: at(7), read: false };
const graded: NotificationData = { id: 11, type: 'FINAL_GRADE_SET', params: { subject: 'Databases', finalGrade: 15 },
  target: 'SUBJECT_EDITION', targetId: 14, createdAt: at(8), read: false };
const mission: NotificationData = { id: 12, type: 'MISSION_COMPLETED', params: { mission: 'MAKE_STUDY_NOTE', coins: 50 },
  target: 'MISSION', targetId: null, createdAt: at(1), read: false };
function ProfileShown() {
  return <p>Profile {useLocation().hash}</p>;
}
function TicketShown() {
  return <p>Ticket {useParams().ticketId}</p>;
}

function SubjectShown() {
  return <p>Subject {useParams().editionId}</p>;
}

function TutorApplicationsShown() {
  const [params] = useSearchParams();
  return <p>Tutor applications for subject {params.get('subjectId')}</p>;
}

const page = (content: NotificationData[], totalPages = 1, number = 0) => ({ content, page: number, size: 20, totalElements: content.length, totalPages });

function answer(first: NotificationData[], unread = first.filter(item => !item.read).length, older?: NotificationData[]) {
  vi.mocked(getNotifications).mockImplementation(async (number = 0) => number === 0 ? page(first, older ? 2 : 1) : page(older ?? [], 2, number));
  vi.mocked(getUnreadNotifications).mockResolvedValue(unread);
}

function renderAt(path: string, role: Role = 'STUDENT') {
  render(
    <StudyMatchProvider>
      <MemoryRouter initialEntries={[path]}>
        <NotificationsProvider role={role}>
          <NotificationsBell />
          <Routes>
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/study-rooms" element={<p>StudyRooms page</p>} />
            <Route path="/groups" element={<p>Study groups page</p>} />
            <Route path="/tutor-applications" element={<TutorApplicationsShown />} />
            <Route path="/achievements" element={<p>Achievements page</p>} />
            <Route path="/help/:ticketId" element={<TicketShown />} />
            <Route path="/profile" element={<ProfileShown />} />
            <Route path="/subjects" element={<p>My subjects page</p>} />
            <Route path="/subjects/:editionId" element={<SubjectShown />} />
            <Route path="/availability" element={<p>Availability page</p>} />
            <Route path="/" element={<p>Home</p>} />
          </Routes>
          <NewAchievement />
        </NotificationsProvider>
      </MemoryRouter>
    </StudyMatchProvider>,
  );
}

const list = () => document.querySelector('.notifications-page .sm-notifs') as HTMLElement;
const titles = () => [...list().querySelectorAll('.sm-notifs__item-title')].map(title => title.textContent);
const bellButton = () => screen.getByRole('button', { name: /notifications/i });

beforeEach(async () => {
  await i18n.changeLanguage('en');
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.mocked(markNotificationRead).mockClear();
  vi.mocked(markAllNotificationsRead).mockClear();
});

describe('notifications', () => {
  it('lists them newest first, each with its message in your language, when it came and whether it was read', async () => {
    answer([cancelled, group, unblocked]);
    renderAt('/notifications');

    await screen.findByText('A StudyRoom was cancelled');
    expect(titles()).toEqual(['A StudyRoom was cancelled', 'Your group is ready', 'Your account is active again']);
    expect(within(list()).getByText(/^Programming I on .+ won't happen\. Reason: Tutor is sick$/)).toBeTruthy();
    expect(within(list()).getByText("You're in group 3 for Project in Databases.")).toBeTruthy();
    expect(within(list()).getByText('5 min. ago')).toBeTruthy();
    expect(within(list()).getAllByLabelText('Unread')).toHaveLength(2);
  });

  it("says you're all caught up when there are none", async () => {
    answer([]);
    renderAt('/notifications');
    expect(await screen.findByRole('heading', { name: 'Notifications' })).toBeTruthy();
    expect(await within(list()).findByText("You're all caught up.")).toBeTruthy();
  });

  it('opening one marks it as read and opens what it is about', async () => {
    answer([cancelled, group]);
    renderAt('/notifications');
    fireEvent.click(await screen.findByRole('button', { name: /Your group is ready/ }));

    expect(await screen.findByText('Study groups page')).toBeTruthy();
    expect(markNotificationRead).toHaveBeenCalledWith(2);
    expect(bellButton().getAttribute('aria-label')).toBe('Notifications, 1 unread');
  });

  it("a ticket's answer opens that ticket", async () => {
    answer([answered]);
    renderAt('/notifications');
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(i18n.t('notifications.types.TICKET_ANSWERED.title')) }));
    expect(await screen.findByText('Ticket 12')).toBeTruthy();
    expect(markNotificationRead).toHaveBeenCalledWith(6);
  });

  it('mark all as read sends it once and brings the count to zero', async () => {
    answer([cancelled, group]);
    renderAt('/notifications');
    await screen.findByText('A StudyRoom was cancelled');
    fireEvent.click(within(list()).getByRole('button', { name: 'Mark all as read' }));

    expect(markAllNotificationsRead).toHaveBeenCalledTimes(1);
    expect(within(list()).queryAllByLabelText('Unread')).toHaveLength(0);
    expect(bellButton().getAttribute('aria-label')).toBe('Notifications');
  });

  it('shows the unread ones again when mark all as read fails', async () => {
    answer([cancelled, group]);
    let fail: (error: Error) => void = () => {};
    vi.mocked(markAllNotificationsRead).mockReturnValueOnce(new Promise((_, reject) => { fail = reject; }));
    renderAt('/notifications');
    await screen.findByText('A StudyRoom was cancelled');

    fireEvent.click(within(list()).getByRole('button', { name: 'Mark all as read' }));
    expect(within(list()).queryAllByLabelText('Unread')).toHaveLength(0);
    fail(new Error('POST /notifications/read failed with status 503'));

    await waitFor(() => expect(within(list()).getAllByLabelText('Unread')).toHaveLength(2));
  });

  it('lets you try again when the notifications fail to load', async () => {
    answer([cancelled]);
    vi.mocked(getNotifications).mockRejectedValueOnce(new Error('GET /notifications failed with status 503'));
    renderAt('/notifications');

    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('A StudyRoom was cancelled')).toBeTruthy();
  });

  it("the bell shows the backend's unread count and the newest ones, and opens one from there", async () => {
    answer([application, cancelled], 25);
    renderAt('/', 'TEACHER');

    await waitFor(() => expect(bellButton().getAttribute('aria-label')).toBe('Notifications, 25 unread'));
    expect(screen.getByText('9+')).toBeTruthy();
    fireEvent.click(bellButton());
    fireEvent.click(await screen.findByRole('button', { name: /New tutor application/ }));

    // a teacher's tutor application opens their applications
    expect(await screen.findByText('Tutor applications for subject 2')).toBeTruthy();
    expect(markNotificationRead).toHaveBeenCalledWith(5);
    // the bell closes once one is picked
    await waitFor(() => expect(screen.queryByRole('button', { name: /New tutor application/ })).toBeNull());
  });

  it('the bell links to the whole list', async () => {
    answer([cancelled]);
    renderAt('/');
    fireEvent.click(bellButton());
    fireEvent.click(await screen.findByRole('link', { name: 'See all notifications' }));

    expect(await screen.findByRole('heading', { name: 'Notifications' })).toBeTruthy();
  });

  it('shows only the unread ones when asked, and says when there are none left', async () => {
    answer([cancelled, group, unblocked]);
    renderAt('/notifications');
    fireEvent.click(await screen.findByRole('radio', { name: 'Unread (2)' }));

    expect(titles()).toEqual(['A StudyRoom was cancelled', 'Your group is ready']);
    fireEvent.click(within(list()).getByRole('button', { name: 'Mark all as read' }));
    expect(await within(list()).findByText('No unread notifications.')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'All' }));
    expect(titles()).toHaveLength(3);
  });

  it('shows the older ones a page at a time', async () => {
    answer([cancelled], 1, [unblocked]);
    renderAt('/notifications');
    fireEvent.click(await screen.findByRole('button', { name: 'Show older' }));

    expect(await within(list()).findByText('Your account is active again')).toBeTruthy();
    expect(getNotifications).toHaveBeenCalledWith(1);
    expect(screen.queryByRole('button', { name: 'Show older' })).toBeNull();
  });

  it('a new achievement shows its badge and a toast once, and stays in the list', async () => {
    answer([achievement, cancelled]);
    renderAt('/notifications');

    const badge = await screen.findByRole('dialog', { name: 'First StudyRoom' });
    expect(within(badge).getByText('Tutor your first StudyRoom.')).toBeTruthy();
    expect(within(badge).getByText(/^Earned on/)).toBeTruthy();
    // the toast and the item in the list
    await waitFor(() => expect(screen.getAllByText('New achievement: First StudyRoom')).toHaveLength(2));
    expect(within(list()).getByText('New achievement: First StudyRoom')).toBeTruthy();
    fireEvent.click(within(badge).getAllByRole('button', { name: 'Close' }).at(-1)!);

    // opening the app again doesn't show it twice
    cleanup();
    renderAt('/notifications');
    await screen.findByText('A StudyRoom was cancelled');
    expect(screen.queryByRole('dialog', { name: 'First StudyRoom' })).toBeNull();
  });

  it('closing a new achievement marks it read, so another browser does not show it again', async () => {
    answer([achievement, cancelled]);
    renderAt('/notifications');

    const badge = await screen.findByRole('dialog', { name: 'First StudyRoom' });
    expect(markNotificationRead).not.toHaveBeenCalled();
    fireEvent.click(within(badge).getAllByRole('button', { name: 'Close' }).at(-1)!);
    expect(markNotificationRead).toHaveBeenCalledWith(4);
    expect(markNotificationRead).toHaveBeenCalledTimes(1);

    // another browser: nothing remembered here, and the backend has it read now
    cleanup();
    localStorage.clear();
    answer([{ ...achievement, read: true }, cancelled]);
    renderAt('/notifications');
    await screen.findByText('A StudyRoom was cancelled');
    expect(screen.queryByRole('dialog', { name: 'First StudyRoom' })).toBeNull();
  });

  it('has every message in Portuguese too', async () => {
    await i18n.changeLanguage('pt');
    answer([group]);
    renderAt('/notifications');
    expect(await screen.findByText('O seu grupo está pronto')).toBeTruthy();
    expect(screen.getByText('Está no grupo 3 de Project em Databases.')).toBeTruthy();
  });

  it('a published timetable says the academic year like the rest of the app', async () => {
    answer([timetable]);
    renderAt('/notifications');
    expect(await screen.findByText('Your timetable is out')).toBeTruthy();
    expect(screen.getByText("The timetable for semester 1 of 2026/2027 is out. Check your classes' times and rooms.")).toBeTruthy();
    cleanup();

    await i18n.changeLanguage('pt');
    renderAt('/notifications');
    expect(await screen.findByText('Saiu o horário do 1.º semestre de 2026/2027. Confirme as horas e salas das suas aulas.')).toBeTruthy();
  });

  it("a moved class names the new weekday in the user's language", async () => {
    answer([moved]);
    renderAt('/notifications');
    expect(await screen.findByText('Databases has moved')).toBeTruthy();
    expect(screen.getByText('Class T1 of Databases is now on Wednesday at 14:00, in B-204, from this week on.')).toBeTruthy();
    cleanup();

    await i18n.changeLanguage('pt');
    renderAt('/notifications');
    expect(await screen.findByText('A turma T1 de Databases passa a ser à quarta-feira às 14:00, na sala B-204, a partir desta semana.')).toBeTruthy();
  });

  it('both attendance warnings say the attendance and the minimum, in both languages', async () => {
    answer([lowAttendance, belowMinimum]);
    renderAt('/notifications');
    expect(await screen.findByText('Your attendance in Databases is low')).toBeTruthy();
    expect(screen.getByText("You've attended 75% of the lessons in Databases. The minimum is 70%.")).toBeTruthy();
    expect(screen.getByText('Your attendance in Databases is below the minimum')).toBeTruthy();
    expect(screen.getByText("You've attended 68% of the lessons in Databases, below the minimum of 70%.")).toBeTruthy();
    cleanup();

    await i18n.changeLanguage('pt');
    renderAt('/notifications');
    expect(await screen.findByText('Assistiu a 75% das aulas de Databases. O mínimo é 70%.')).toBeTruthy();
    expect(screen.getByText('Assistiu a 68% das aulas de Databases, abaixo do mínimo de 70%.')).toBeTruthy();
  });

  it('a completed mission names the mission and its coins, in both languages (#680)', async () => {
    answer([mission]);
    renderAt('/notifications');
    expect(await screen.findByText('Mission completed: Write a study note')).toBeTruthy();
    expect(screen.getByText('You earned 50 coins to spend in the Store.')).toBeTruthy();
    cleanup();

    await i18n.changeLanguage('pt');
    renderAt('/notifications');
    expect(await screen.findByText('Missão concluída: Escreva uma nota de estudo')).toBeTruthy();
    expect(screen.getByText('Ganhou 50 moedas para gastar na Loja.')).toBeTruthy();
  });

  it("an attendance warning opens that subject's attendance on the profile", async () => {
    answer([lowAttendance]);
    renderAt('/notifications');
    fireEvent.click(await screen.findByRole('button', { name: /Your attendance in Databases is low/ }));
    expect(await screen.findByText('Profile #attendance-14')).toBeTruthy();
    cleanup();

    answer([belowMinimum]);
    renderAt('/notifications');
    fireEvent.click(await screen.findByRole('button', { name: /below the minimum/ }));
    expect(await screen.findByText('Profile #attendance-14')).toBeTruthy();
  });

  it("a final grade opens the student's grades of that subject", async () => {
    answer([graded]);
    renderAt('/notifications');
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(i18n.t('notifications.types.FINAL_GRADE_SET.title', { subject: 'Databases' })) }));
    expect(await screen.findByText('Subject 14')).toBeTruthy();
    expect(markNotificationRead).toHaveBeenCalledWith(11);
  });

  it.each([
    [{ ...unblocked, read: false }, 'Your account is active again'],
    [{ ...moved, target: null, targetId: null }, 'Databases has moved'],
  ] as const)('marks a notification with no destination as read from the list', async (notification, name) => {
    answer([notification]);
    renderAt('/notifications');
    const title = await screen.findByText(name);
    const row = title.closest('li')!;
    expect(title.closest('button')).toBeNull();
    fireEvent.click(within(row).getByRole('button', { name: 'Mark as read' }));
    expect(markNotificationRead).toHaveBeenCalledWith(notification.id);
    expect(within(row).queryByLabelText('Unread')).toBeNull();
    expect(bellButton().getAttribute('aria-label')).toBe('Notifications');
    expect(screen.getByRole('heading', { name: 'Notifications' })).toBeTruthy();
  });

  it('opens a subject from the bell and marks a notification with no destination as read in place', async () => {
    answer([graded, { ...unblocked, read: false }]);
    renderAt('/');
    await waitFor(() => expect(bellButton().getAttribute('aria-label')).toBe('Notifications, 2 unread'));
    fireEvent.click(bellButton());

    const title = await screen.findByText('Your account is active again');
    const row = title.closest('li')!;
    expect(title.closest('button')).toBeNull();
    fireEvent.click(within(row).getByRole('button', { name: 'Mark as read' }));
    expect(markNotificationRead).toHaveBeenNthCalledWith(1, unblocked.id);
    expect(within(row).queryByLabelText('Unread')).toBeNull();
    expect(bellButton().getAttribute('aria-label')).toBe('Notifications, 1 unread');
    expect(screen.getByText('Home')).toBeTruthy();

    const subjectNotification = new RegExp(i18n.t('notifications.types.FINAL_GRADE_SET.title', { subject: 'Databases' }));
    fireEvent.click(screen.getByRole('button', { name: subjectNotification }));
    expect(await screen.findByText('Subject 14')).toBeTruthy();
    expect(markNotificationRead).toHaveBeenNthCalledWith(2, graded.id);
    expect(bellButton().getAttribute('aria-label')).toBe('Notifications');
    await waitFor(() => expect(screen.queryByRole('button', { name: subjectNotification })).toBeNull());
  });
});

describe('pathOf', () => {
  const notification = (type: NotificationData['type'], target: NotificationData['target'], targetId: number | null): NotificationData =>
    ({ id: 1, type, params: {}, target, targetId, createdAt: at(1), read: false });

  it.each([
    ['GRADE_GIVEN', '/subjects/14'],
    ['GRADE_CHANGED', '/subjects/14'],
    ['FINAL_GRADE_SET', '/subjects/14'],
    ['EVALUATION_SESSION_SCHEDULED', '/subjects/14'],
    ['EVALUATION_SESSION_CHANGED', '/subjects/14'],
    ['EVALUATION_SESSION_CANCELLED', '/subjects/14'],
  ])('a student\'s %s opens the subject grades', (type, expected) => {
    expect(pathOf(notification(type, 'SUBJECT_EDITION', 14), 'STUDENT')).toBe(expected);
  });

  it("a published timetable opens the student's subjects and the teacher's availability", () => {
    expect(pathOf(notification('SCHEDULE_PUBLISHED', null, null), 'STUDENT')).toBe('/subjects');
    expect(pathOf(notification('SCHEDULE_PUBLISHED', null, null), 'TEACHER')).toBe('/availability');
    expect(pathOf(notification('SCHEDULE_PUBLISHED', null, null), 'STAFF')).toBeNull();
  });

  it.each(['CLASS_MOVED', 'CLASS_MOVE_REJECTED'])('a %s opens the subject for a student and availability for a teacher', (type) => {
    expect(pathOf(notification(type, 'SUBJECT_EDITION', 14), 'STUDENT')).toBe('/subjects/14');
    expect(pathOf(notification(type, 'SUBJECT_EDITION', 14), 'TEACHER')).toBe('/availability');
  });

  it('an attendance warning still opens the profile attendance', () => {
    expect(pathOf(notification('ATTENDANCE_WARNING', 'SUBJECT_EDITION', 14), 'STUDENT')).toBe('/profile#attendance-14');
  });

  it('a completed mission opens Missions (#680)', () => {
    expect(pathOf(notification('MISSION_COMPLETED', 'MISSION', null), 'STUDENT')).toBe('/missions');
  });
});
