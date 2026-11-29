package com.studymatch.repositories;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import com.studymatch.models.Assignment;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Grade;

public interface GradeRepository extends JpaRepository<Grade, Long> {

  // the grade sheet: the enrolment and assignment come in the same select, the sheet loaded them already
  @EntityGraph(attributePaths = { "enrolment", "assignment" })
  List<Grade> findByEnrolment_SubjectEditionId(Long subjectEditionId);

  List<Grade> findByEnrolment(Enrolment enrolment);

  // my grades: all of one student's grades in one select, every subject
  @EntityGraph(attributePaths = { "enrolment", "assignment" })
  List<Grade> findByEnrolment_Student_Number(Long studentNumber);

  Optional<Grade> findByEnrolmentAndAssignment(Enrolment enrolment, Assignment assignment);

}
