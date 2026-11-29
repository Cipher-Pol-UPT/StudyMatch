package com.studymatch.repositories;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import com.studymatch.models.AcademicYear;
import com.studymatch.models.ClassSection;

public interface ClassSectionRepository extends JpaRepository<ClassSection, Long> {

  // generate schedule: what the timetable needs of every class in the same select, not one select per class
  @EntityGraph(attributePaths = { "teacher", "subjectEdition", "subjectEdition.subject",
      "subjectEdition.subject.weeklySessions", "subjectEdition.subject.degreeSubjects",
      "subjectEdition.subject.degreeSubjects.degree" })
  List<ClassSection> findBySubjectEdition_AcademicYear(AcademicYear academicYear);

  // the calendar (#357): the classes a teacher teaches, in every year
  List<ClassSection> findByTeacher_Number(Long teacherNumber);

  // a class by its edition and code, the way the frontend knows it
  Optional<ClassSection> findBySubjectEdition_IdAndCode(Long subjectEditionId, String code);

}
