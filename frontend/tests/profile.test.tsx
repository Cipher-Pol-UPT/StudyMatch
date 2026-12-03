import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { ProfilePage } from '../src/pages/profile/ProfilePage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { MyAttendanceData, StudentProfileData } from '../src/types/studentProfile';

const BANNER = 'data:image/png;base64,iVBORw0KGgo=';

const PFP = 'data:image/jpeg;base64,/9j/4AAQ';

const profile: StudentProfileData = {
  number: 50001,
  name: 'Test Student',
  banner: BANNER,
  pfp: PFP,
  aboutMe: 'Test about me',
  skills: ['Test Skill'],
  interests: ['Test Interest'],
  languages: ['PORTUGUESE'],
  tutorBadges: [],
  achievements: [],
  privateProfile: {
    institutionalEmail: '50001@students.test.com',
    degree: 'Test Degree',
    curricularYear: 2,
    personalityProfile: { openness: 0.4, conscientiousness: 0.7, extraversion: 0.8, agreeableness: 0.6, neuroticism: 0.3 },
    attendance: 75,
    hasAcademicHistory: true,
  },
};

interface BackendReply {
  status: number;
  body: unknown;
}

const attendance: MyAttendanceData = {
  minimum: 70,
  warning: 75,
  attendanceApplicable: true,
  subjects: [
    { subjectEditionId: 11, subjectCode: 'DB', subjectName: 'Databases', attendance: 90 },
    { subjectEditionId: 12, subjectCode: 'SQ', subjectName: 'Software Quality', attendance: 74.5 },
    { subjectEditionId: 13, subjectCode: 'NET', subjectName: 'Networks', attendance: 69.9 },
    { subjectEditionId: 14, subjectCode: 'AI', subjectName: 'Artificial Intelligence', attendance: null },
  ],
};

function mockBackend(replies: { load?: BackendReply[]; save?: BackendReply; attendance?: BackendReply }) {
  const loads = [...(replies.load ?? [{ status: 200, body: profile }])];
  const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
    const reply = String(url).endsWith('/me/attendance') ? replies.attendance ?? { status: 200, body: attendance }
      : init?.method === 'PUT' ? replies.save! : loads.shift() ?? { status: 200, body: profile };
    return new Response(JSON.stringify(reply.body), { status: reply.status });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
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

describe('profile view', () => {
  it('shows the student their own profile from the backend', async () => {
    const fetchMock = mockBackend({});
    renderProfilePage();

    expect(await screen.findByRole('heading', { name: 'Test Student' })).toBeTruthy();
    expect(screen.getByText('Test about me')).toBeTruthy();
    expect(screen.getByText('50001@students.test.com', { exact: false })).toBeTruthy();
    expect(screen.getByText('75%')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith('/api/students/me/profile', expect.objectContaining({ method: 'GET' }));
  });

  it('shows the profile photo instead of the initials', async () => {
    mockBackend({});
    renderProfilePage();

    await screen.findByRole('heading', { name: 'Test Student' });

    expect(document.querySelector(`img[src="${PFP}"]`)).toBeTruthy();
  });

  it('says there is no academic history yet', async () => {
    mockBackend({
      load: [{ status: 200, body: { ...profile, privateProfile: { ...profile.privateProfile, attendance: null, hasAcademicHistory: false } } }],
      attendance: { status: 200, body: { ...attendance, subjects: [] } },
    });
    renderProfilePage();

    expect(await screen.findByText('No academic history yet')).toBeTruthy();
  });

  it('colours a subject at the warning level and below the minimum, with the minimum under it', async () => {
    mockBackend({});
    renderProfilePage();

    const subjects = within(await screen.findByRole('list', { name: 'Attendance by subject' }));
    const row = (subject: string) => subjects.getByText(subject).closest('li')!;
    expect(row('Databases').querySelector('.sm-status--neutral')!.textContent).toBe('90%');
    expect(row('Software Quality').querySelector('.sm-status--warning')!.textContent).toBe('74%');
    expect(row('Networks').querySelector('.sm-status--danger')!.textContent).toBe('69%');
    expect(within(row('Software Quality')).getByText('Minimum 70%')).toBeTruthy();
    expect(within(row('Networks')).getByText('Minimum 70%')).toBeTruthy();
    expect(within(row('Databases')).queryByText('Minimum 70%')).toBeNull();
    expect(within(row('Artificial Intelligence')).getByText('No lessons yet')).toBeTruthy();
  });

  it('colours nothing with a special statute', async () => {
    const statute = { ...attendance, attendanceApplicable: false, subjects: attendance.subjects.map(subject => ({ ...subject, attendance: null })) };
    const fetchMock = mockBackend({
      load: [{ status: 200, body: { ...profile, privateProfile: { ...profile.privateProfile, attendance: null } } }],
      attendance: { status: 200, body: statute },
    });
    renderProfilePage();

    expect(await screen.findByRole('heading', { name: 'Test Student' })).toBeTruthy();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/students/me/attendance', expect.objectContaining({ method: 'GET' })));
    expect(screen.queryByRole('list', { name: 'Attendance by subject' })).toBeNull();
    expect(screen.queryByText('Minimum 70%')).toBeNull();
  });

  it('still shows the profile when the attendance cannot be loaded', async () => {
    mockBackend({ attendance: { status: 500, body: {} } });
    renderProfilePage();

    expect(await screen.findByRole('heading', { name: 'Test Student' })).toBeTruthy();
    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Attendance by subject' })).toBeNull();
  });

  it('lets the student try again when the profile cannot be loaded', async () => {
    mockBackend({ load: [{ status: 500, body: {} }, { status: 200, body: profile }] });
    renderProfilePage();

    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { name: 'Test Student' })).toBeTruthy();
  });
});

describe('edit profile', () => {
  it('rings the profile photo in the card\'s colour, not white, so it follows the theme', async () => {
    mockBackend({});
    renderProfilePage();

    await openEditProfile();

    const photo = screen.getByRole('button', { name: 'Change profile photo' }).closest('.sm-avatar-up') as HTMLElement;
    expect(photo.style.getPropertyValue('--ring')).toBe('var(--sm-surface)');
  });

  it('saves the changes with the current banner and profile photo and shows a confirmation', async () => {
    const saved = { ...profile, aboutMe: 'New test about me' };
    const fetchMock = mockBackend({ save: { status: 200, body: saved } });
    renderProfilePage();

    await openEditProfile();
    fireEvent.change(screen.getByLabelText('About me'), { target: { value: 'New test about me' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Profile updated.')).toBeTruthy();
    expect(screen.getByText('New test about me')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith('/api/students/me/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': 'test-csrf-token' },
      credentials: 'include',
      body: JSON.stringify({
        banner: BANNER,
        pfp: PFP,
        aboutMe: 'New test about me',
        skills: ['Test Skill'],
        interests: ['Test Interest'],
        languages: ['PORTUGUESE'],
      }),
    });
  });

  it('shows the backend message when no language is selected', async () => {
    mockBackend({ save: { status: 400, body: { code: 'AT_LEAST_ONE_LANGUAGE_REQUIRED' } } });
    renderProfilePage();

    await openEditProfile();
    fireEvent.click(screen.getByRole('button', { name: 'Portuguese' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Select at least one language.')).toBeTruthy();
  });

  it('shows the backend message for an invalid banner', async () => {
    mockBackend({ save: { status: 400, body: { code: 'INVALID_BANNER' } } });
    renderProfilePage();

    await openEditProfile();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Use a JPG or PNG image up to 5 MB.')).toBeTruthy();
  });

  it('shows the backend message for an invalid profile photo', async () => {
    mockBackend({ save: { status: 400, body: { code: 'INVALID_PROFILE_PHOTO' } } });
    renderProfilePage();

    await openEditProfile();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Use a JPG or PNG image up to 1 MB.')).toBeTruthy();
  });

  it('shows a field error the backend reports for a skill under the skills field', async () => {
    mockBackend({
      save: { status: 400, body: { code: 'VALIDATION_FAILED', fieldErrors: [{ field: 'skills[]', code: 'NOT_BLANK' }] } },
    });
    renderProfilePage();

    await openEditProfile();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Check the highlighted fields.')).toBeTruthy();
    expect(screen.getByText('This field is required.')).toBeTruthy();
  });

  it('discards the changes on cancel', async () => {
    const fetchMock = mockBackend({});
    renderProfilePage();

    await openEditProfile();
    fireEvent.change(screen.getByLabelText('About me'), { target: { value: 'Unsaved about me' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.getByText('Test about me')).toBeTruthy());
    expect(screen.queryByText('Unsaved about me')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalledWith('/api/students/me/profile', expect.objectContaining({ method: 'PUT' }));
  });
});
