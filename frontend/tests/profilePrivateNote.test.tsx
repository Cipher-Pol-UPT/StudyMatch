import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '../src/i18n';
import { toProfileView } from '../src/pages/profile/toProfileView';
import { ProfileView, StudyMatchProvider } from '../src/studymatch-ui';
import type { StudentProfileData } from '../src/types/studentProfile';

const profile: StudentProfileData = {
  number: 50001, name: 'Test Student', banner: null, pfp: null, aboutMe: null, skills: [], interests: [], languages: [],
  tutorBadges: [], achievements: [],
  privateProfile: {
    institutionalEmail: '50001@students.test.com', degree: 'Test Degree', curricularYear: 2,
    personalityProfile: { openness: 0.6, conscientiousness: 0.4, extraversion: 0.8, agreeableness: 0.5, neuroticism: 0.9 },
    attendance: 87.5, hasAcademicHistory: true,
  },
};

const show = (canEdit: boolean) =>
  render(<StudyMatchProvider><ProfileView profile={toProfileView(profile)} viewer={{ showPrivate: true, canEdit }} /></StudyMatchProvider>);

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(cleanup);

describe('who can see the private cards (#672)', () => {
  it('the student reads that only they, their teachers and staff see them', () => {
    show(true);

    expect(screen.getAllByText('Only you, your teachers and staff see this')).toHaveLength(2);
    expect(screen.queryByText('Private')).toBeNull();
  });

  it('a teacher or staff reads it about the student, not about "you"', () => {
    show(false);

    expect(screen.getAllByText('Only the student, their teachers and staff see this')).toHaveLength(2);
    expect(screen.queryByText('Only you, your teachers and staff see this')).toBeNull();
  });
});
