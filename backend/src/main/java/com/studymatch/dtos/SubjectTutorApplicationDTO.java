package com.studymatch.dtos;

import java.time.LocalDateTime;
import java.util.List;

import com.studymatch.enums.TutorApplicationStatus;

// approve tutor application (#81): an application for a subject as its teacher sees it, with what they need to
// decide. a decided one (#659) also says who decided it, when, and the reason a rejection gave; those are null while
// it's pending. finalGrade, position and editionSize (how many were ranked, for "3 of 150", #700) are null when a
// grade correction took the applicant's pass away. subjectId says which subject when one list has several
public record SubjectTutorApplicationDTO(
    Long applicationId,
    Long subjectId,
    Long studentNumber,
    String studentName,
    Integer finalGrade,
    Integer position,
    Integer editionSize,
    String motivation,
    List<TutorBadgeDTO> previousRatings,
    LocalDateTime submittedAt,
    TutorApplicationStatus status,
    LocalDateTime decidedAt,
    String decidedBy,
    String rejectionReason) {
}
