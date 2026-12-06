import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { ProfilePage } from '../src/pages/profile/ProfilePage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import { headerLinks, profileLinkUrl, spotifyEmbedUrl } from '../src/studymatch-ui/blocks/profile/ProfileLinks.shared';
import { ProfileLink } from '../src/types/enums';
import type { StudentProfileData } from '../src/types/studentProfile';

const TRACK = 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC';

const profile: StudentProfileData = {
  number: 50001,
  name: 'Test Student',
  developer: false,
  banner: null,
  pfp: null,
  aboutMe: 'Test about me',
  skills: [],
  interests: [],
  languages: ['PORTUGUESE'],
  links: { GITHUB: 'test-student', DISCORD: 'test.student', XBOX: 'Test Student#1234', WEBSITE: 'https://example.com/me', SPOTIFY: TRACK },
  tutorBadges: [],
  achievements: [],
  privateProfile: null,
};

interface BackendReply {
  status: number;
  body: unknown;
}

// the profile loads from GET, links save to PUT me/profile/links and the rest to PUT me/profile
function mockBackend(replies: { load?: StudentProfileData; links?: BackendReply; save?: BackendReply } = {}) {
  const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
    const path = String(url);
    let reply: BackendReply = { status: 200, body: replies.load ?? profile };
    if (path.endsWith('/me/attendance')) {
      reply = { status: 404, body: {} };
    } else if (init?.method === 'PUT') {
      reply = (path.endsWith('/me/profile/links') ? replies.links : replies.save) ?? { status: 200, body: profile };
    }
    return new Response(JSON.stringify(reply.body), { status: reply.status });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

// jsdom has no clipboard
function stubClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
}

function puts(fetchMock: ReturnType<typeof mockBackend>) {
  return fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT').map(([url, init]) => [String(url), init?.body]);
}

function renderProfilePage() {
  render(<StudyMatchProvider><MemoryRouter><ProfilePage /></MemoryRouter></StudyMatchProvider>);
}

async function openEditProfile() {
  fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }));
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  document.cookie = 'XSRF-TOKEN=test-csrf-token';
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('profile link addresses', () => {
  it.each([
    ['INSTAGRAM', 'test.student', 'https://www.instagram.com/test.student/'],
    ['X', 'test_student', 'https://x.com/test_student'],
    ['LINKEDIN', 'test-student', 'https://www.linkedin.com/in/test-student'],
    ['GITHUB', 'test-student', 'https://github.com/test-student'],
    ['TIKTOK', 'test.student', 'https://www.tiktok.com/@test.student'],
    ['YOUTUBE', 'test-student', 'https://www.youtube.com/@test-student'],
    ['TWITCH', 'test_student', 'https://www.twitch.tv/test_student'],
    ['FACEBOOK', 'test.student', 'https://www.facebook.com/test.student'],
    ['REDDIT', 'test-student', 'https://www.reddit.com/user/test-student'],
    ['STEAM', 'test_student', 'https://steamcommunity.com/id/test_student'],
  ] as const)('opens %s at its profile page', (link, name, url) => {
    // Act + Assert
    expect(profileLinkUrl(link, name)).toBe(url);
  });

  it('encodes a YouTube handle in another script', () => {
    // Act + Assert
    expect(profileLinkUrl('YOUTUBE', 'テスト')).toBe('https://www.youtube.com/@%E3%83%86%E3%82%B9%E3%83%88');
  });

  it.each(['DISCORD', 'XBOX', 'PLAYSTATION'] as const)('has no page for %s', link => {
    // Act + Assert
    expect(profileLinkUrl(link, 'test_student')).toBeNull();
  });

  it.each([
    ['https://example.com/me', 'https://example.com/me'],
    ['http://example.com', null],
    ['javascript:alert(1)', null],
    ['not a link', null],
  ])('opens the website %s only over https', (website, url) => {
    // Act + Assert
    expect(profileLinkUrl('WEBSITE', website)).toBe(url);
  });

  it.each([
    [TRACK, 'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC'],
    ['https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M', 'https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M'],
    ['https://open.spotify.com/episode/4uLU6hMCjMI75M1A2tKUQC', null],
    ['https://example.com/track/4uLU6hMCjMI75M1A2tKUQC', null],
    ['https://open.spotify.com/track/short', null],
  ])('plays %s in Spotify\'s player when it can', (link, embed) => {
    // Act + Assert
    expect(spotifyEmbedUrl(link)).toBe(embed);
  });

  it('puts every link but Spotify in the header, in the platforms\' order', () => {
    // Arrange
    const all = Object.fromEntries(ProfileLink.map(link => [link, 'test']));

    // Act + Assert
    expect(headerLinks(all)).toEqual(ProfileLink.filter(link => link !== 'SPOTIFY'));
    expect(headerLinks({ SPOTIFY: TRACK, WEBSITE: '', GITHUB: 'test' })).toEqual(['GITHUB']);
  });
});

describe('profile links on the profile', () => {
  it('opens a profile page in a new tab', async () => {
    // Arrange
    mockBackend();

    // Act
    renderProfilePage();

    // Assert
    const links = within(await screen.findByRole('list', { name: 'Links' }));
    const github = links.getByRole('link', { name: 'GitHub: test-student' });
    expect(github.getAttribute('href')).toBe('https://github.com/test-student');
    expect(github.getAttribute('target')).toBe('_blank');
    expect(github.getAttribute('rel')).toBe('noopener noreferrer');
    expect(links.getByRole('link', { name: 'Website: https://example.com/me' }).getAttribute('href')).toBe('https://example.com/me');
  });

  it('shows the Discord and Xbox names and copies them', async () => {
    // Arrange
    mockBackend();
    const writeText = vi.fn<(text: string) => Promise<void>>(async () => undefined);
    stubClipboard(writeText);
    renderProfilePage();

    // Act
    const links = within(await screen.findByRole('list', { name: 'Links' }));
    fireEvent.click(links.getByRole('button', { name: 'Copy test.student (Discord)' }));

    // Assert
    expect(await screen.findByText('Discord name copied.')).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith('test.student');
    expect(links.getByText('Test Student#1234')).toBeTruthy();
    expect(links.queryByRole('link', { name: /Discord|Xbox/ })).toBeNull();
  });

  it('says so when the name can\'t be copied', async () => {
    // Arrange
    mockBackend();
    stubClipboard(async () => { throw new Error('denied'); });
    renderProfilePage();

    // Act
    fireEvent.click(await screen.findByRole('button', { name: 'Copy Test Student#1234 (Xbox)' }));

    // Assert
    expect(await screen.findByText('Couldn\'t copy the Xbox name.')).toBeTruthy();
  });

  it('plays the Spotify link in Spotify\'s player', async () => {
    // Arrange
    mockBackend();

    // Act
    renderProfilePage();

    // Assert
    const player = await screen.findByTitle('Spotify player');
    expect(player.getAttribute('src')).toBe('https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC');
  });

  it('shows nothing without links', async () => {
    // Arrange
    mockBackend({ load: { ...profile, links: {} } });

    // Act
    renderProfilePage();

    // Assert
    await screen.findByRole('heading', { name: 'Test Student' });
    expect(screen.queryByRole('list', { name: 'Links' })).toBeNull();
    expect(screen.queryByTitle('Spotify player')).toBeNull();
  });
});

describe('profile links in the editor', () => {
  it('has a field for each platform, filled in with the saved links', async () => {
    // Arrange
    mockBackend();
    renderProfilePage();

    // Act
    await openEditProfile();

    // Assert
    for (const link of ProfileLink) {
      expect(screen.getByLabelText(i18n.t(`profileLinks.${link}`))).toBeTruthy();
    }
    expect((screen.getByLabelText('GitHub') as HTMLInputElement).value).toBe('test-student');
    expect((screen.getByLabelText('Spotify') as HTMLInputElement).value).toBe(TRACK);
    expect(screen.getByText('The part after linkedin.com/in/')).toBeTruthy();
  });

  it('saves only the links with Save links, a cleared one sent blank, and stays in the editor', async () => {
    // Arrange - the backend keeps the GitHub name without the @
    const saved = { ...profile, links: { GITHUB: 'other-student' } };
    const fetchMock = mockBackend({ links: { status: 200, body: saved } });
    renderProfilePage();
    await openEditProfile();

    // Act
    fireEvent.change(screen.getByLabelText('GitHub'), { target: { value: '@other-student' } });
    fireEvent.change(screen.getByLabelText('Discord'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save links' }));

    // Assert
    expect(await screen.findByText('Links saved.')).toBeTruthy();
    const sent = puts(fetchMock);
    expect(sent.map(([url]) => url)).toEqual(['/api/students/me/profile/links']);
    expect(JSON.parse(String(sent[0][1]))).toEqual({ links: { ...profile.links, GITHUB: '@other-student', DISCORD: '' } });
    expect((screen.getByLabelText('GitHub') as HTMLInputElement).value).toBe('other-student');
    expect((screen.getByLabelText('Discord') as HTMLInputElement).value).toBe('');
  });

  it('shows the saved links on the profile after Cancel', async () => {
    // Arrange
    const saved = { ...profile, links: { GITHUB: 'other-student' } };
    mockBackend({ links: { status: 200, body: saved } });
    renderProfilePage();
    await openEditProfile();

    // Act
    fireEvent.change(screen.getByLabelText('GitHub'), { target: { value: 'other-student' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save links' }));
    await screen.findByText('Links saved.');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    // Assert
    expect(await screen.findByRole('link', { name: 'GitHub: other-student' })).toBeTruthy();
  });

  it('keeps the links as they were when the profile\'s Save fails with changed links in the form', async () => {
    // Arrange - a valid new GitHub name, and an about me the backend refuses
    const fetchMock = mockBackend({
      save: { status: 400, body: { code: 'VALIDATION_FAILED', fieldErrors: [{ field: 'aboutMe', code: 'SIZE', params: { max: 500 } }] } },
    });
    renderProfilePage();
    await openEditProfile();

    // Act
    fireEvent.change(screen.getByLabelText('GitHub'), { target: { value: 'other-student' } });
    fireEvent.change(screen.getByLabelText('About me'), { target: { value: 'x'.repeat(501) } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Check the highlighted fields.');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    // Assert - only the profile was sent, and the profile still has the old link
    expect(puts(fetchMock).map(([url]) => url)).toEqual(['/api/students/me/profile']);
    expect(await screen.findByRole('link', { name: 'GitHub: test-student' })).toBeTruthy();
  });

  it.each([
    ['links', 'profile'],
    ['profile', 'links'],
  ] as const)('keeps both saves when the %s reply comes back before the %s one', async (first, second) => {
    // Arrange - each reply has the other save's old values, as the backend sent them before it ran
    const withNewLinks = { ...profile, links: { GITHUB: 'other-student' } };
    const withNewAboutMe = { ...profile, aboutMe: 'New about me' };
    const release: Record<'links' | 'profile', () => void> = { links: () => undefined, profile: () => undefined };
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (url, init) => {
      const path = String(url);
      if (init?.method !== 'PUT') {
        return new Response(JSON.stringify(path.endsWith('/me/attendance') ? {} : profile), { status: path.endsWith('/me/attendance') ? 404 : 200 });
      }
      const save = path.endsWith('/me/profile/links') ? 'links' : 'profile';
      await new Promise<void>(resolve => { release[save] = resolve; });
      return new Response(JSON.stringify(save === 'links' ? withNewLinks : withNewAboutMe), { status: 200 });
    }));
    renderProfilePage();
    await openEditProfile();
    fireEvent.change(screen.getByLabelText('GitHub'), { target: { value: 'other-student' } });
    fireEvent.change(screen.getByLabelText('About me'), { target: { value: 'New about me' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save links' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    // Act
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === 'PUT')).toHaveLength(2));
    release[first]();
    await screen.findByText(first === 'links' ? 'Links saved.' : 'Profile updated.');
    release[second]();
    await screen.findByText(second === 'links' ? 'Links saved.' : 'Profile updated.');

    // Assert
    expect(await screen.findByText('New about me')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'GitHub: other-student' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'GitHub: test-student' })).toBeNull();
  });

  it('shows a wrong username under its platform', async () => {
    // Arrange
    const fetchMock = mockBackend({ links: { status: 400, body: { code: 'INVALID_PROFILE_USERNAME', params: { link: 'GITHUB' } } } });
    renderProfilePage();
    await openEditProfile();

    // Act
    fireEvent.change(screen.getByLabelText('GitHub'), { target: { value: '-bad-' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save links' }));

    // Assert
    const error = await screen.findByText('That isn\'t a valid GitHub username.');
    expect(screen.getByLabelText('GitHub').getAttribute('aria-invalid')).toBe('true');
    expect(error.id).toBe(screen.getByLabelText('GitHub').getAttribute('aria-describedby'));
    expect(puts(fetchMock).map(([url]) => url)).toEqual(['/api/students/me/profile/links']);
  });

  it.each([
    ['WEBSITE_NOT_HTTPS', 'Website', 'Your website has to start with https://.'],
    ['INVALID_WEBSITE', 'Website', 'Use a full website address, like https://example.com.'],
    ['INVALID_SPOTIFY_LINK', 'Spotify', 'Use an open.spotify.com link to a song, an artist, an album or a playlist.'],
  ])('shows %s under the %s field', async (code, field, message) => {
    // Arrange
    mockBackend({ links: { status: 400, body: { code } } });
    renderProfilePage();
    await openEditProfile();

    // Act
    fireEvent.change(screen.getByLabelText(field), { target: { value: 'changed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save links' }));

    // Assert
    await waitFor(() => expect(screen.getByLabelText(field).getAttribute('aria-invalid')).toBe('true'));
    expect(screen.getByText(message)).toBeTruthy();
  });
});
