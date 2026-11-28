package com.studymatch.dtos;

import java.util.Comparator;

import com.studymatch.enums.EnrolmentStatus;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Subject;

// finalGrade is null while the subject is still in progress; the edition id is for changing class (staff)
// and for opening the subject from My subjects (student)
public record EnrolmentRecordDTO(Long subjectEditionId, String subjectCode, String subjectName, int ects,
    int academicYear, String classSection, EnrolmentStatus status, Integer finalGrade) {

  // my subjects and my grades: newest year first, then by name
  public static final Comparator<EnrolmentRecordDTO> NEWEST_FIRST = Comparator
      .comparingInt(EnrolmentRecordDTO::academicYear).reversed()
      .thenComparing(EnrolmentRecordDTO::subjectName)
      .thenComparing(EnrolmentRecordDTO::subjectEditionId);

  public static EnrolmentRecordDTO from(Enrolment enrolment) {
    Subject subject = enrolment.getSubjectEdition().getSubject();
    return new EnrolmentRecordDTO(enrolment.getSubjectEdition().getId(), subject.getCode(), subject.getName(),
        subject.getEcts(),
        enrolment.getSubjectEdition().getAcademicYear().getStartYear(), enrolment.getClassSection().getCode(),
        enrolment.getStatus(), enrolment.getFinalGrade());
  }

}
