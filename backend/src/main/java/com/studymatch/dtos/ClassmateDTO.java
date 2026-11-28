package com.studymatch.dtos;

import com.studymatch.models.Enrolment;
import com.studymatch.models.Student;

// one row of a subject's classmates: only the public part, the picture comes from /students/{number}/pfp
public record ClassmateDTO(Long number, String name, String classSection) {

  public static ClassmateDTO from(Enrolment enrolment) {
    Student student = enrolment.getStudent();
    return new ClassmateDTO(student.getNumber(), student.getName(), enrolment.getClassSection().getCode());
  }

}
