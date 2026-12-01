package com.studymatch.repositories;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.studymatch.enums.EnrolmentStatus;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Student;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;

public interface EnrolmentRepository extends JpaRepository<Enrolment, Long> {

  List<Enrolment> findByStudent(Student student);

  // list my subjects: each row's subject, year and class in the same select, not one select per subject
  @EntityGraph(attributePaths = { "subjectEdition", "subjectEdition.subject", "subjectEdition.academicYear",
      "classSection" })
  List<Enrolment> findByStudent_Number(Long studentNumber);

  // an edition's enrolments: each student and their class in the same select, not one select per student
  @EntityGraph(attributePaths = { "student", "student.degree", "student.personalityProfile", "classSection" })
  List<Enrolment> findBySubjectEditionId(Long subjectEditionId);

  // list classmates: only the public part shows, so the degree and personality profile stay behind
  @EntityGraph(attributePaths = { "student", "classSection" })
  List<Enrolment> findWithStudentBySubjectEditionId(Long subjectEditionId);

  // analytics: each student comes with their profile in the same select, not one select per student
  @EntityGraph(attributePaths = { "student", "student.degree", "student.personalityProfile", "classSection",
      "subjectEdition", "subjectEdition.subject", "subjectEdition.subject.category" })
  List<Enrolment> findBySubjectEdition_AcademicYear(AcademicYear academicYear);
  // analytics: every group member's finished subjects at once, with the ECTS to weigh them
  @EntityGraph(attributePaths = { "student", "subjectEdition", "subjectEdition.subject" })
  List<Enrolment> findByStudentInAndFinalGradeIsNotNull(Collection<Student> students);

  // grouping evidence: every enrolment of these students with its class and category
  @EntityGraph(attributePaths = { "classSection", "subjectEdition", "subjectEdition.subject",
      "subjectEdition.subject.category" })
  List<Enrolment> findWithSubjectByStudentIn(Collection<Student> students);

  List<Enrolment> findByClassSection(ClassSection classSection);

  // publish schedule: the students of the classes that changed, in one select
  @EntityGraph(attributePaths = "student")
  List<Enrolment> findWithStudentByClassSectionIn(Collection<ClassSection> classSections);

  Optional<Enrolment> findBySubjectEditionIdAndStudent_Number(Long subjectEditionId, Long studentNumber);

  List<Enrolment> findBySubjectEdition_AcademicYearAndFinalGradeIsNull(AcademicYear academicYear);

  boolean existsByStudent(Student student);

  boolean existsByStudentAndSubjectEdition(Student student, SubjectEdition subjectEdition);

  boolean existsByStudentAndSubjectEdition_SubjectAndStatus(Student student, Subject subject, EnrolmentStatus status);

  boolean existsByStudentAndSubjectEdition_Teachers_Number(Student student, Long teacherNumber);

  // join StudyRoom (#45): the student is enrolled in the subject's edition for that academic year
  boolean existsByStudent_NumberAndSubjectEdition_SubjectAndSubjectEdition_AcademicYear(
      Long studentNumber, Subject subject, AcademicYear academicYear);

  boolean existsByStudent_NumberAndSubjectEdition_SubjectAndStatus(
      Long studentNumber, Subject subject, EnrolmentStatus status);

  interface SectionCount {
    Long getSectionId();

    long getStudents();
  }

  // StudyRoom suggestions (#449): the subjects a student can join StudyRooms of, in one query. The same rule as
  // joining: enrolled in this year's edition and not passed in any year
  @Query("""
      select distinct e.subjectEdition.subject from Enrolment e
      where e.student.number = :studentNumber and e.subjectEdition.academicYear = :academicYear
        and not exists (select p from Enrolment p where p.student.number = :studentNumber
          and p.subjectEdition.subject = e.subjectEdition.subject and p.status = :passed)""")
  List<Subject> findStudyRoomSubjects(Long studentNumber, AcademicYear academicYear, EnrolmentStatus passed);

  // generate schedule: how many seats each class of the year needs, counted in the database
  @Query("select e.classSection.id as sectionId, count(e) as students from Enrolment e "
      + "where e.subjectEdition.academicYear = :academicYear group by e.classSection.id")
  List<SectionCount> countByClassSection(AcademicYear academicYear);

}
