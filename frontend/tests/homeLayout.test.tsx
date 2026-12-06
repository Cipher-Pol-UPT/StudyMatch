import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { HomePage } from '../src/pages/home/HomePage';
import { DEFAULT_LAYOUT, homeRows, moveCard, withEveryCard } from '../src/pages/home/homeLayout';
import { StudyMatchProvider, type StudentProfile } from '../src/studymatch-ui';
import type { CurrentUser } from '../src/types/currentUser';
import type { HomeCard } from '../src/types/enums';
import type { HomeCardData } from '../src/types/homeLayout';

vi.mock('../src/api/notes', () => ({ getNotes: vi.fn(async () => []) }));

const student: CurrentUser = {
  number: 45123, name: 'Ana Silva', institutionalEmail: '45123@studymatch.com',
  role: 'STUDENT', mustChangePassword: false, personalityTestRequired: false,
};

const withPass: StudentProfile = {
  name: 'Ana Silva', studentNumber: '45123', institutionalEmail: '45123@studymatch.com', curricularYear: 2,
  programme: 'Computer Engineering', skills: [], interests: [], languages: ['PORTUGUESE'],
  personality: { openness: 60, conscientiousness: 55, extraversion: 40, agreeableness: 70, neuroticism: 30 },
};

interface BackendReply {
  status: number;
  body?: unknown;
}

// the layout from GET /users/me/home, a PUT answered with save, and an empty week
function mockBackend(layout: HomeCardData[] | null, save: BackendReply = { status: 204 }) {
  const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
    const path = String(url);
    if (path.endsWith('/users/me/home')) {
      if (init?.method === 'PUT') {
        return new Response(save.body === undefined ? null : JSON.stringify(save.body), { status: save.status });
      }
      return layout ? Response.json({ cards: layout }) : new Response('{}', { status: 500 });
    }
    return Response.json([]);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function savedBodies(fetchMock: ReturnType<typeof mockBackend>) {
  return fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT').map(([, init]) => JSON.parse(String(init?.body)));
}

function layoutOf(...cards: [HomeCard, boolean][]): HomeCardData[] {
  return cards.map(([card, visible]) => ({ card, visible }));
}

function renderHome(profile: StudentProfile | null = null) {
  render(<StudyMatchProvider><MemoryRouter>
    <HomePage currentUser={student} profile={profile} />
  </MemoryRouter></StudyMatchProvider>);
}

// the headings of the wide cards, in the order the home shows them
function cardHeadings() {
  return screen.queryAllByRole('heading', { level: 2 })
    .map(heading => heading.textContent)
    .filter(text => ['Quick actions', 'This week', 'Notes'].includes(text ?? ''));
}

async function openEditor() {
  const edit = await screen.findByRole<HTMLButtonElement>('button', { name: 'Edit home' });
  await waitFor(() => expect(edit.disabled).toBe(false));
  fireEvent.click(edit);
}

const custom = layoutOf(['STUDENT_PASS', true], ['GETTING_STARTED', true], ['NEXT_ACHIEVEMENT', true], ['TUTORING', true],
  ['WEEK', true], ['QUICK_ACTIONS', true], ['STICKY_NOTES', false]);

beforeEach(async () => {
  await i18n.changeLanguage('en');
  document.cookie = 'XSRF-TOKEN=test-csrf-token';
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('home layout helpers', () => {
  it('leaves out a card it doesn\'t know or has twice and adds the missing ones at the end, showing', () => {
    // Arrange
    const reply = [{ card: 'WEEK', visible: false }, { card: 'OLD_CARD', visible: true }, { card: 'WEEK', visible: true }] as unknown as HomeCardData[];

    // Act
    const cards = withEveryCard(reply);

    // Assert
    expect(cards).toEqual([{ card: 'WEEK', visible: false }, ...DEFAULT_LAYOUT.filter(entry => entry.card !== 'WEEK')]);
  });

  it('swaps a card with the one next to it and leaves the ends alone', () => {
    // Arrange
    const cards = layoutOf(['WEEK', true], ['STICKY_NOTES', false], ['QUICK_ACTIONS', true]);

    // Act
    const down = moveCard(cards, 0, 1);
    const pastTheTop = moveCard(cards, 0, -1);
    const pastTheBottom = moveCard(cards, 2, 1);

    // Assert
    expect(down.map(entry => entry.card)).toEqual(['STICKY_NOTES', 'WEEK', 'QUICK_ACTIONS']);
    expect(pastTheTop).toEqual(cards);
    expect(pastTheBottom).toEqual(cards);
  });

  it('puts the small cards next to each other in one row, and splits them around a wide one', () => {
    // Act
    const rows = homeRows(['GETTING_STARTED', 'TUTORING', 'WEEK', 'NEXT_ACHIEVEMENT', 'STICKY_NOTES']);

    // Assert
    expect(rows).toEqual([
      { kind: 'small', cards: ['GETTING_STARTED', 'TUTORING'] },
      { kind: 'wide', card: 'WEEK' },
      { kind: 'small', cards: ['NEXT_ACHIEVEMENT'] },
      { kind: 'wide', card: 'STICKY_NOTES' },
    ]);
  });
});

describe('the student home follows the saved layout', () => {
  it('shows the cards in the saved order without the hidden ones', async () => {
    // Arrange
    mockBackend(custom);

    // Act
    renderHome();

    // Assert
    await waitFor(() => expect(cardHeadings()).toEqual(['This week', 'Quick actions']));
  });

  it('shows the default home when the layout doesn\'t load', async () => {
    // Arrange
    mockBackend(null);

    // Act
    renderHome();

    // Assert
    await waitFor(() => expect(cardHeadings()).toEqual(['Quick actions', 'This week', 'Notes']));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Edit home' }).disabled).toBe(false);
  });

  it('shows the default home when the reply has no list of cards', async () => {
    // Arrange
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async url => Response.json(String(url).endsWith('/users/me/home') ? {} : [])));

    // Act
    renderHome();

    // Assert
    await waitFor(() => expect(cardHeadings()).toEqual(['Quick actions', 'This week', 'Notes']));
  });

  it('keeps editing available when every card is hidden', async () => {
    // Arrange
    mockBackend(DEFAULT_LAYOUT.map(entry => ({ ...entry, visible: false })));

    // Act
    renderHome();

    // Assert
    expect(await screen.findByText('All home cards are hidden.')).toBeTruthy();
    expect(cardHeadings()).toEqual([]);
    await openEditor();
    expect(screen.getByRole('region', { name: 'Customize your home' })).toBeTruthy();
  });

  it('keeps the pass beside the greeting while it\'s first, and moves it down with the cards after that', async () => {
    // Arrange
    mockBackend(layoutOf(['WEEK', true], ['STUDENT_PASS', true]));
    renderHome(withPass);

    // Act
    await waitFor(() => expect(document.querySelector('.home__pass .sm-pass-scene')).toBeTruthy());

    // Assert
    expect(document.querySelector('.home__head .sm-pass-scene')).toBeNull();
    const week = screen.getByRole('heading', { name: 'This week' });
    const pass = document.querySelector('.home__pass') as HTMLElement;
    expect(week.compareDocumentPosition(pass) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('customizing the home', () => {
  it('shows a focusable Edit home button before the card list on the default home', async () => {
    mockBackend(DEFAULT_LAYOUT);
    renderHome(withPass);

    const cards = await screen.findByRole('heading', { name: 'Quick actions' });
    const edit = screen.getByRole<HTMLButtonElement>('button', { name: 'Edit home' });
    expect(edit.tabIndex).toBe(0);
    expect(edit.disabled).toBe(false);
    expect(edit.closest('header')).toBeNull();
    expect(edit.compareDocumentPosition(cards) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('changes the home as you go and saves the whole layout', async () => {
    // Arrange
    const fetchMock = mockBackend(DEFAULT_LAYOUT);
    renderHome();
    await openEditor();

    // Act
    fireEvent.click(screen.getByRole('switch', { name: 'Show Notes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Move This week up' }));
    const preview = cardHeadings();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    // Assert
    expect(preview).toEqual(['This week', 'Quick actions']);
    expect(await screen.findByText('Home saved.')).toBeTruthy();
    expect(savedBodies(fetchMock)).toEqual([{ cards: layoutOf(['STUDENT_PASS', true], ['GETTING_STARTED', true],
      ['NEXT_ACHIEVEMENT', true], ['TUTORING', true], ['WEEK', true], ['QUICK_ACTIONS', true], ['STICKY_NOTES', false]) }]);
    expect(screen.queryByText('Customize your home')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit home' }));
    expect(cardHeadings()).toEqual(['This week', 'Quick actions']);
  });

  it('goes back to the saved home with Cancel and sends nothing', async () => {
    // Arrange
    const fetchMock = mockBackend(custom);
    renderHome();
    await openEditor();

    // Act
    fireEvent.click(screen.getByRole('switch', { name: 'Show Notes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    // Assert
    expect(cardHeadings()).toEqual(['This week', 'Quick actions']);
    expect(savedBodies(fetchMock)).toEqual([]);
    expect(screen.queryByText('Customize your home')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit home' }));
  });

  it('goes back to the default layout, which saves like any other', async () => {
    // Arrange
    const fetchMock = mockBackend(custom);
    renderHome();
    await openEditor();

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Back to default' }));
    const reset = screen.getByRole('button', { name: 'Back to default' }) as HTMLButtonElement;
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    // Assert
    expect(reset.disabled).toBe(true);
    await screen.findByText('Home saved.');
    expect(savedBodies(fetchMock)).toEqual([{ cards: DEFAULT_LAYOUT }]);
    expect(cardHeadings()).toEqual(['Quick actions', 'This week', 'Notes']);
  });

  it('keeps the changes and says why when the backend refuses them', async () => {
    // Arrange
    mockBackend(DEFAULT_LAYOUT, { status: 400, body: { code: 'HOME_CARD_REPEATED' } });
    renderHome();
    await openEditor();

    // Act
    fireEvent.click(screen.getByRole('switch', { name: 'Show Notes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    // Assert
    expect(await screen.findByText('Each card can only be on your home once.')).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Show Notes' }).getAttribute('aria-checked')).toBe('false');
    expect(screen.queryByText('Home saved.')).toBeNull();
  });

  it('keeps the focus on the moved card and says where it went', async () => {
    // Arrange
    mockBackend(DEFAULT_LAYOUT);
    renderHome();
    await openEditor();

    // Act - Week is 6th of 7, so one step down takes it to the end, where its down arrow is off
    fireEvent.click(screen.getByRole('button', { name: 'Move This week down' }));

    // Assert
    const list = document.querySelector('.home-layout__list') as HTMLElement;
    expect(within(list).getAllByRole('listitem').at(-1)?.textContent).toContain('This week');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Move This week up' }));
    expect(screen.getByText('This week is now 7 of 7.')).toBeTruthy();
  });

  it('moves the focus into the editor when it opens', async () => {
    // Arrange
    mockBackend(DEFAULT_LAYOUT);
    renderHome();

    // Act
    await openEditor();

    // Assert
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Customize your home' }));
    expect(screen.queryByRole('button', { name: 'Edit home' })).toBeNull();
  });
});
