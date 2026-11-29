import { describe, expect, it } from 'vitest';
import { toProfileView } from '../src/pages/profile/toProfileView';
import type { MyAttendanceData, StudentProfileData } from '../src/types/studentProfile';

const profile: StudentProfileData = {
  number: 50001,
  name: 'Test Student',
  banner: 'data:image/png;base64,iVBORw0KGgo=',
  pfp: 'data:image/jpeg;base64,/9j/4AAQ',
  aboutMe: 'Test about me',
  skills: ['Test Skill'],
  interests: ['Test Interest'],
  languages: ['PORTUGUESE'],
  tutorBadges: [{ subject: 'Test Subject', averageRating: 4.5, ratingCount: 2 }],
  achievements: [{ achievement: 'FIRST_STUDYROOM', earnedAt: '2026-10-10T15:00:00' }],
  privateProfile: {
    institutionalEmail: '50001@students.test.com',
    degree: 'Test Degree',
    curricularYear: 2,
    personalityProfile: { openness: 0.6, conscientiousness: 0.4, extraversion: 0.8, agreeableness: 0.5, neuroticism: 0.9 },
    attendance: 87.5,
    hasAcademicHistory: true,
  },
};

describe('profile view mapping', () => {
  it('maps the backend profile to the library profile', () => {
    const view = toProfileView(profile);

    expect(view.studentNumber).toBe('50001');
    expect(view.programme).toBe('Test Degree');
    expect(view.institutionalEmail).toBe('50001@students.test.com');
    expect(view.bannerUrl).toBe('data:image/png;base64,iVBORw0KGgo=');
    expect(view.avatarUrl).toBe('data:image/jpeg;base64,/9j/4AAQ');
    expect(view.tutorBadges).toEqual([{ subject: 'Test Subject', rating: 4.5, ratings: 2 }]);
    expect(view.achievements).toEqual([{ id: 'FIRST_STUDYROOM', earnedAt: '2026-10-10T15:00:00' }]);
  });

  it('shows the personality profile as percentages', () => {
    const view = toProfileView(profile);

    expect(view.personality).toEqual({ openness: 60, conscientiousness: 40, extraversion: 80, agreeableness: 50, neuroticism: 90 });
  });

  it('rounds the attendance', () => {
    expect(toProfileView(profile).attendance).toBe(88);
  });

  it('hides the attendance without academic history', () => {
    const view = toProfileView({ ...profile, privateProfile: { ...profile.privateProfile!, hasAcademicHistory: false } });

    expect(view.attendance).toBeUndefined();
  });

  it('keeps a missing attendance as not applicable when there is academic history', () => {
    const view = toProfileView({ ...profile, privateProfile: { ...profile.privateProfile!, attendance: null } });

    expect(view.attendance).toBeNull();
  });

  it('leaves a tutor badge without ratings without a rating', () => {
    const view = toProfileView({ ...profile, tutorBadges: [{ subject: 'Test Subject', averageRating: null, ratingCount: 0 }] });

    expect(view.tutorBadges).toEqual([{ subject: 'Test Subject', rating: undefined, ratings: 0 }]);
  });

  it('shows only the public part when there is no private profile', () => {
    const view = toProfileView({ ...profile, privateProfile: null });

    expect(view.personality).toBeUndefined();
    expect(view.attendance).toBeUndefined();
    expect(view.institutionalEmail).toBe('');
  });
});

describe('attendance per subject', () => {
  const subject = (subjectEditionId: number, attendance: number | null) =>
    ({ subjectEditionId, subjectCode: `S${subjectEditionId}`, subjectName: `Subject ${subjectEditionId}`, attendance });
  const myAttendance = (attendanceApplicable: boolean, ...subjects: ReturnType<typeof subject>[]): MyAttendanceData =>
    ({ minimum: 70, warning: 75, attendanceApplicable, subjects });
  const tones = (data: MyAttendanceData) => toProfileView(profile, data).subjectAttendance?.map(row => row.tone);

  it('colours at the warning level and under it, the warning level itself included', () => {
    expect(tones(myAttendance(true, subject(1, 75.1), subject(2, 75), subject(3, 70)))).toEqual([undefined, 'warning', 'warning']);
  });

  it('colours below the minimum as danger, and floors it so 69.9 never reads 70', () => {
    const view = toProfileView(profile, myAttendance(true, subject(1, 69.9)));

    expect(view.subjectAttendance).toEqual([{ id: '1', subject: 'Subject 1', attendance: 69, tone: 'danger' }]);
    expect(view.attendanceMinimum).toBe(70);
  });

  it('leaves a subject with no lessons yet uncoloured', () => {
    expect(tones(myAttendance(true, subject(1, null)))).toEqual([undefined]);
  });

  it('shows no subjects with a statute, or before the attendance loads', () => {
    expect(toProfileView(profile, myAttendance(false, subject(1, null))).subjectAttendance).toBeUndefined();
    expect(toProfileView(profile).subjectAttendance).toBeUndefined();
  });
});
