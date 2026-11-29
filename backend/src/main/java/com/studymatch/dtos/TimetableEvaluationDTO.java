package com.studymatch.dtos;

import java.time.LocalDateTime;

import com.studymatch.models.Assignment;
import com.studymatch.models.EvaluationSession;
import com.studymatch.models.Subject;

// an evaluation session in a room's week, without who's sitting it
public record TimetableEvaluationDTO(Long sessionId, Long assignmentId, String assignment, Long subjectEditionId,
    String subjectCode, String subject, LocalDateTime startsAt, LocalDateTime endsAt) {

  public static TimetableEvaluationDTO from(EvaluationSession session) {
    Assignment assignment = session.getAssignment();
    Subject subject = assignment.getSubjectEdition().getSubject();
    return new TimetableEvaluationDTO(session.getId(), assignment.getId(), assignment.getName(),
        assignment.getSubjectEdition().getId(), subject.getCode(), subject.getName(), session.getStartsAt(),
        session.getEndsAt());
  }

}
