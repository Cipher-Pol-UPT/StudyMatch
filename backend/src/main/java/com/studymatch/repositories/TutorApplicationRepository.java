package com.studymatch.repositories;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import com.studymatch.enums.TutorApplicationStatus;
import com.studymatch.models.TutorApplication;

import jakarta.persistence.LockModeType;

public interface TutorApplicationRepository extends JpaRepository<TutorApplication, Long> {

  // approve tutor application (#81): lock the application so two teachers can't both decide it as PENDING
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<TutorApplication> findLockedById(Long id);

  List<TutorApplication> findByStudentNumberAndStatus(Long studentNumber, TutorApplicationStatus status);

  // apply for tutoring (#41): only a Pending one blocks a new application, a Rejected or cancelled one doesn't
  boolean existsByStudentNumberAndSubjectIdAndStatus(Long studentNumber, Long subjectId,
      TutorApplicationStatus status);

  // approve tutor application (#81): the applications a teacher has to decide, oldest first. Each student comes in the
  // same select, not one select per row (#659)
  @EntityGraph(attributePaths = { "student", "subject" })
  List<TutorApplication> findBySubjectIdAndStatusOrderBySubmittedAtAsc(Long subjectId,
      TutorApplicationStatus status);

  // see decided tutor applications (#659): one page of the approved and/or rejected ones of these subjects, in the
  // page's order, with who decided in the same select
  @EntityGraph(attributePaths = { "student", "subject", "decidedBy" })
  Page<TutorApplication> findBySubjectIdInAndStatusIn(Collection<Long> subjectIds,
      Collection<TutorApplicationStatus> statuses, Pageable pageable);

}
