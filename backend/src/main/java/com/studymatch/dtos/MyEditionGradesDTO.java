package com.studymatch.dtos;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import com.studymatch.enums.AssignmentType;
import com.studymatch.models.Assignment;
import com.studymatch.models.Enrolment;

// my grades: one edition's assignments with the student's grade; weightsComplete false means no final grade yet
public record MyEditionGradesDTO(EnrolmentRecordDTO subject, List<MyGrade> assignments, boolean weightsComplete) {

  // grade null means not graded yet
  public record MyGrade(Long id, String name, AssignmentType type, LocalDate date, int weight, Double grade) {

    public static MyGrade from(Assignment assignment, Double grade) {
      return new MyGrade(assignment.getId(), assignment.getName(), assignment.getType(), assignment.getDate(),
          assignment.getWeight().movePointRight(2).intValue(), grade);
    }

  }

  // grades by assignment id, the assignments already in the order they happen
  public static MyEditionGradesDTO from(Enrolment enrolment, List<Assignment> assignments, Map<Long, Double> grades,
      boolean weightsComplete) {
    return new MyEditionGradesDTO(EnrolmentRecordDTO.from(enrolment),
        assignments.stream().map(assignment -> MyGrade.from(assignment, grades.get(assignment.getId()))).toList(),
        weightsComplete);
  }

}
