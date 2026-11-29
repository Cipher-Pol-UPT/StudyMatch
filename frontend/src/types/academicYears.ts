// the four dates of an academic year's semesters (#334), as yyyy-mm-dd
export interface SemesterDatesData {
  semester1Start: string;
  semester1End: string;
  semester2Start: string;
  semester2End: string;
}

// startYear 2026 is 2026/2027; semesters is null for a year from before #334
export interface AcademicYearData {
  startYear: number;
  semesters: SemesterDatesData | null;
}

// an enrolment of the current year with no final grade yet, a warning before starting the next one (#66)
export interface UnfinishedEnrolmentData {
  studentNumber: number;
  studentName: string;
  subjectCode: string;
  subjectName: string;
  classSection: string;
}

// what Start academic year would do; currentStartYear is null before the first year
export interface NextAcademicYearData {
  nextStartYear: number;
  currentStartYear: number | null;
  unfinishedEnrolments: UnfinishedEnrolmentData[];
}

// the year Staff saw in the preview, so starting twice can't skip one
export interface StartAcademicYearRequest {
  startYear: number;
  semesters: SemesterDatesData;
}

// a day, or a range, without classes (#336); lastDay is the same as firstDay for one day
export interface DayOffData {
  id: number;
  firstDay: string;
  lastDay: string;
  reason: string;
}

export interface DayOffRequest {
  firstDay: string;
  lastDay: string | null;
  reason: string;
}
