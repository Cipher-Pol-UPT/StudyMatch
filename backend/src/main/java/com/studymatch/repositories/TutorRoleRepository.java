package com.studymatch.repositories;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import com.studymatch.models.Student;
import com.studymatch.models.TutorRole;

public interface TutorRoleRepository extends JpaRepository<TutorRole, Long> {

  List<TutorRole> findByStudent(Student student);

  // see decided tutor applications (#659): every applicant's roles with their subject, in one select
  @EntityGraph(attributePaths = { "student", "subject" })
  List<TutorRole> findWithSubjectByStudentIn(Collection<Student> students);

  List<TutorRole> findByStudentNumberOrderBySubjectNameAsc(Long studentNumber);

  Optional<TutorRole> findByStudentNumberAndSubjectId(Long studentNumber, Long subjectId);

}
