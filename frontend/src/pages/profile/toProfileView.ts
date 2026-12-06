import type { StudentProfile } from '../../studymatch-ui';
import type { MyAttendanceData, PrivateProfileData, StudentProfileData } from '../../types/studentProfile';
import { toPercentages } from '../personality/personalityScores';

export function toProfileView(data: StudentProfileData, myAttendance?: MyAttendanceData | null): StudentProfile {
  const privateProfile = data.privateProfile;
  const personality = privateProfile?.personalityProfile
    ? toPercentages(privateProfile.personalityProfile)
    : undefined;

  return {
    name: data.name,
    developer: data.developer,
    wearing: data.wearing,
    studentNumber: String(data.number),
    institutionalEmail: privateProfile?.institutionalEmail ?? '',
    programme: privateProfile?.degree ?? '',
    curricularYear: privateProfile?.curricularYear ?? 0,
    bannerUrl: data.banner,
    avatarUrl: data.pfp,
    aboutMe: data.aboutMe ?? undefined,
    skills: data.skills,
    interests: data.interests,
    languages: data.languages,
    links: data.links ?? {},
    personality,
    attendance: toAttendance(privateProfile),
    ...toSubjectAttendance(myAttendance),
    tutorBadges: data.tutorBadges.map(badge => ({
      subject: badge.subject,
      subjectId: badge.subjectId,
      rating: badge.averageRating ?? undefined,
      ratings: badge.ratingCount,
    })),
    achievements: data.achievements.map(earned => ({ id: earned.achievement, earnedAt: earned.earnedAt })),
  };
}

function toAttendance(privateProfile: PrivateProfileData | null): number | null | undefined {
  if (!privateProfile?.hasAcademicHistory) {
    return undefined;
  }
  if (privateProfile.attendance === null) {
    return null;
  }
  return Math.round(privateProfile.attendance);
}

// with a statute nothing is coloured, the ring already says not applicable (GR7)
function toSubjectAttendance(myAttendance?: MyAttendanceData | null): Pick<StudentProfile, 'subjectAttendance' | 'attendanceMinimum'> {
  if (!myAttendance?.attendanceApplicable) {
    return {};
  }
  return {
    attendanceMinimum: myAttendance.minimum,
    subjectAttendance: myAttendance.subjects.map(subject => ({
      id: String(subject.subjectEditionId),
      subject: subject.subjectName,
      // floored like the warning's text, so 69.9 never reads as the minimum
      attendance: subject.attendance === null ? null : Math.floor(subject.attendance),
      tone: toneOf(subject.attendance, myAttendance),
    })),
  };
}

// the same lines the backend warns at (#452): below the minimum, then at the warning level or under
function toneOf(attendance: number | null, { minimum, warning }: MyAttendanceData) {
  if (attendance === null) {
    return undefined;
  }
  if (attendance < minimum) {
    return 'danger';
  }
  return attendance <= warning ? 'warning' : undefined;
}
