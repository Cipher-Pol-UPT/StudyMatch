import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { MyGroupsPage } from '../src/pages/student/groups/MyGroupsPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { MyGroupData } from '../src/types/groups';

const ME = 50001;
const member = (number: number, name: string, blocked = false) => ({ number, name, institutionalEmail: `${number}@school.pt`, blocked });
// latest assignment first, as the backend sends them
const groups: MyGroupData[] = [
  {
    id: 12, number: 2, subjectCode: 'WEB', subjectName: 'Web Programming', assignmentId: 5, assignmentName: 'Final project',
    assignmentDate: '2026-12-15', members: [member(ME, 'Ana Silva'), member(50002, 'Bruno Costa'), member(50003, 'Carla Dias')],
  },
  {
    id: 7, number: 1, subjectCode: 'DB', subjectName: 'Databases', assignmentId: 3, assignmentName: 'Schema design',
    assignmentDate: '2026-11-02', members: [member(ME, 'Ana Silva'), member(50004, 'Duarte Reis', true)],
  },
];

function backend(answer: unknown, status = 200) {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(answer), { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderPage() {
  render(
    <StudyMatchProvider>
      <MemoryRouter initialEntries={['/groups']}>
        <Routes>
          <Route path="/groups" element={<MyGroupsPage me={ME} profilePath="/profile" />} />
          <Route path="/classmates/:number" element={<h1>Classmate page</h1>} />
          <Route path="/profile" element={<h1>My profile page</h1>} />
        </Routes>
      </MemoryRouter>
    </StudyMatchProvider>,
  );
}

const card = (assignment: string, subject: string) => within(screen.getByRole('region', { name: `${assignment}, ${subject}` }));

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('my groups', () => {
  it('shows one card per group in the order they come, with the subject, group, due date and members', async () => {
    const fetchMock = backend(groups);
    renderPage();

    await screen.findByText('Final project');
    expect(String(fetchMock.mock.calls[0][0])).toBe('/api/students/me/groups');
    // only the cards, the provider has a region of its own for toasts
    const cards = within(document.querySelector('.my-groups__grid') as HTMLElement).getAllByRole('region');
    expect(cards.map(region => region.getAttribute('aria-label'))).toEqual(['Final project, Web Programming', 'Schema design, Databases']);

    const web = card('Final project', 'Web Programming');
    expect(web.getByText('WEB · Web Programming · Group 2 · due Dec 15, 2026')).toBeTruthy();
    expect(web.getAllByRole('link').map(link => link.textContent)).toEqual([
      expect.stringContaining('Ana Silva'), expect.stringContaining('Bruno Costa'), expect.stringContaining('Carla Dias'),
    ]);
    expect(web.getByText('50002@school.pt')).toBeTruthy();
  });

  it('opens a member\'s public profile', async () => {
    backend(groups);
    renderPage();
    const link = (await screen.findAllByRole('link', { name: /Bruno Costa/ }))[0];
    expect(link.getAttribute('href')).toBe('/classmates/50002');

    fireEvent.click(link);
    expect(await screen.findByRole('heading', { name: 'Classmate page' })).toBeTruthy();
  });

  it('opens My profile from your own row, marked as you', async () => {
    backend(groups);
    renderPage();
    await screen.findByText('Final project');
    const mine = card('Final project', 'Web Programming').getByRole('link', { name: /Ana Silva/ });
    expect(mine.getAttribute('href')).toBe('/profile');
    expect(within(mine).getByText('You')).toBeTruthy();
  });

  it('still shows a blocked member, marked as blocked', async () => {
    backend(groups);
    renderPage();
    await screen.findByText('Schema design');
    const blocked = card('Schema design', 'Databases').getByRole('link', { name: /Duarte Reis/ });
    expect(within(blocked).getByText('Account blocked')).toBeTruthy();
    expect(within(card('Final project', 'Web Programming').getByRole('link', { name: /Bruno Costa/ })).queryByText('Account blocked')).toBeNull();
  });

  it('shows an empty state when no groups are published yet', async () => {
    backend([]);
    renderPage();
    expect(await screen.findByText('No groups yet')).toBeTruthy();
    expect(screen.getByText('Your groups show here once a teacher publishes them.')).toBeTruthy();
  });

  it('shows the error with a retry when the list does not load', async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(new Response(JSON.stringify(groups), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Final project')).toBeTruthy();
  });
});
