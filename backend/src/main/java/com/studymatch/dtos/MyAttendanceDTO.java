package com.studymatch.dtos;

import java.util.List;

import com.studymatch.models.Enrolment;
import com.studymatch.models.Subject;

// attendance per subject of the current year, with the lines the profile colours by (#452). attendanceApplicable
// is false with an active statute and every attendance is null, its type is never sent (GR7)
public record MyAttendanceDTO(int minimum, int warning, boolean attendanceApplicable,
    List<SubjectAttendance> subjects) {

  // attendance is null before the class's first lesson too
  public record SubjectAttendance(Long subjectEditionId, String subjectCode, String subjectName, Double attendance) {

    public static SubjectAttendance from(Enrolment enrolment, Double attendance) {
      Subject subject = enrolment.getSubjectEdition().getSubject();
      return new SubjectAttendance(enrolment.getSubjectEdition().getId(), subject.getCode(), subject.getName(),
          attendance);
    }

  }

}
