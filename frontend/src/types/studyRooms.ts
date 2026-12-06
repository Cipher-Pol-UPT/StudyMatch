import type { StudyRoomStatus } from './enums';

export interface TutorSubjectData { subjectId: number; subjectName: string }
// whether the server can create the Meet link, so the form only offers it then (#681)
export interface MeetLinksData { automatic: boolean }
export interface SubjectData { id: number; name: string }
// Apply for tutoring (#40): a subject you passed, your rank in it and whether you can apply
export interface TutorEligibleSubjectData {
  subjectId: number; subjectName: string; finalGrade: number; position: number; editionSize: number;
  eligible: boolean; hasPendingApplication: boolean; hasTutorRole: boolean; hasCurrentEdition: boolean;
}
export interface TutorApplicationData {
  id: number; subjectId: number; subjectName: string; status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'; submittedAt: string;
}
export interface CreateStudyRoomRequest {
  subjectId: number | null; startsAt: string | null; endsAt: string | null;
  description: string | null; capacity: number; link: string | null; open: boolean;
}
// Edit StudyRoom (#51): everything but the subject, which can't change
export type UpdateStudyRoomRequest = Omit<CreateStudyRoomRequest, 'subjectId'>;
// the View StudyRoom (#43) calendar row: the link is null unless you host the room or already joined
export interface StudyRoomData {
  id: number; subjectId: number; subjectName: string; tutorNumber: number; tutorName: string;
  startsAt: string; endsAt: string; description: string | null; capacity: number; link: string | null;
  status: StudyRoomStatus; participantCount: number; availablePlaces: number; open: boolean;
}
// the View StudyRoom (#43) detail: the calendar row plus the tutor's rating and what you can do
export interface StudyRoomDetailData extends StudyRoomData {
  tutorAverageRating: number | null; tutorRatingCount: number;
  hosted: boolean; joined: boolean; canJoin: boolean;
}
// Confirm StudyRoom attendance (#55): someone who joined a room you host, and whether they came
export interface ParticipantData { number: number; name: string; attended: boolean }
