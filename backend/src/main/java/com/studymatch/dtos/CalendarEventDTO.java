package com.studymatch.dtos;

import java.time.LocalDate;
import java.time.LocalDateTime;

import com.studymatch.enums.CalendarEventType;
import com.studymatch.models.Assignment;
import com.studymatch.models.ClassSection;
import com.studymatch.models.EvaluationSession;
import com.studymatch.models.Lesson;
import com.studymatch.models.StudyRoom;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;

// one event of the calendar (#357). id is what the page opens: the lesson, the assignment (an evaluation session's
// too) or the StudyRoom. An assignment has a date and no time, so it's allDay with only date; the others have startsAt and endsAt.
// subjectEditionId is null for a StudyRoom, which belongs to a subject and not to one year's edition.
// sessionId is the evaluation session's own id, null for the rest. open and description are only for a StudyRoom (#685)
public record CalendarEventDTO(CalendarEventType type, Long id, String title, Long subjectEditionId,
    String subjectCode, String subject, boolean allDay, LocalDate date, LocalDateTime startsAt, LocalDateTime endsAt,
    String classSection, String room, Long sessionId, Boolean open, String description) {

  public static CalendarEventDTO from(Lesson lesson) {
    ClassSection section = lesson.getClassSection();
    SubjectEdition edition = section.getSubjectEdition();
    Subject subject = edition.getSubject();
    return new CalendarEventDTO(CalendarEventType.LESSON, lesson.getId(), subject.getName(), edition.getId(),
        subject.getCode(), subject.getName(), false, lesson.getStartsAt().toLocalDate(), lesson.getStartsAt(),
        lesson.getEndsAt(), section.getCode(), lesson.getRoom() == null ? null : lesson.getRoom().getCode(), null, null, null);
  }

  public static CalendarEventDTO from(Assignment assignment) {
    SubjectEdition edition = assignment.getSubjectEdition();
    Subject subject = edition.getSubject();
    return new CalendarEventDTO(CalendarEventType.ASSIGNMENT, assignment.getId(), assignment.getName(),
        edition.getId(), subject.getCode(), subject.getName(), true, assignment.getDate(), null, null, null, null, null, null, null);
  }

  public static CalendarEventDTO from(StudyRoom room) {
    Subject subject = room.getTutorRole().getSubject();
    return new CalendarEventDTO(CalendarEventType.STUDY_ROOM, room.getId(), subject.getName(), null,
        subject.getCode(), subject.getName(), false, room.getStartsAt().toLocalDate(), room.getStartsAt(),
        room.getEndsAt(), null, null, null, room.isOpen(), room.getDescription());
  }

  public static CalendarEventDTO from(EvaluationSession session) {
    Assignment assignment = session.getAssignment();
    SubjectEdition edition = assignment.getSubjectEdition();
    Subject subject = edition.getSubject();
    return new CalendarEventDTO(CalendarEventType.EVALUATION_SESSION, assignment.getId(), assignment.getName(),
        edition.getId(), subject.getCode(), subject.getName(), false, session.getStartsAt().toLocalDate(),
        session.getStartsAt(), session.getEndsAt(), null, session.getRoom().getCode(), session.getId(), null, null);
  }

}
