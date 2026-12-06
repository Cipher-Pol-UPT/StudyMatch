import type { Achievement, Language, ProfileLink } from './enums';
import type { PersonalityProfileData } from './personalityProfile';
import type { WornItems } from './store';

export interface PrivateProfileData {
  institutionalEmail: string;
  degree: string;
  curricularYear: number;
  personalityProfile: PersonalityProfileData | null;
  attendance: number | null;
  hasAcademicHistory: boolean;
}

export interface TutorBadgeData {
  subject: string;
  subjectId: number;
  averageRating: number | null;
  ratingCount: number;
}

export interface AchievementBadgeData {
  achievement: Achievement;
  earnedAt: string;
}

export interface StudentProfileData {
  number: number;
  name: string;
  // one of StudyMatch's developers (#545)
  developer?: boolean;
  wearing?: WornItems;
  banner: string | null;
  pfp: string | null;
  aboutMe: string | null;
  skills: string[];
  interests: string[];
  languages: Language[];
  // only the links the student filled in (#547), SPOTIFY is an open.spotify.com link
  links: Partial<Record<ProfileLink, string>>;
  tutorBadges: TutorBadgeData[];
  achievements: AchievementBadgeData[];
  privateProfile: PrivateProfileData | null;
}

// attendance is null before the class's first lesson, and for every subject with a statute (attendanceApplicable false)
export interface SubjectAttendanceData {
  subjectEditionId: number;
  subjectCode: string;
  subjectName: string;
  attendance: number | null;
}

// the student's attendance per subject this year, with the lines the profile colours by (#453)
export interface MyAttendanceData {
  minimum: number;
  warning: number;
  attendanceApplicable: boolean;
  subjects: SubjectAttendanceData[];
}

export interface UpdateProfileRequest {
  banner: string | null;
  pfp: string | null;
  aboutMe: string;
  skills: string[];
  interests: string[];
  languages: Language[];
}
