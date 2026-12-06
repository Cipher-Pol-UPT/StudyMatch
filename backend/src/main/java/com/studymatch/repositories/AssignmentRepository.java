package com.studymatch.repositories;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import com.studymatch.models.Assignment;
import com.studymatch.models.SubjectEdition;

import jakarta.persistence.LockModeType;

public interface AssignmentRepository extends JpaRepository<Assignment, Long> {

  List<Assignment> findBySubjectEdition(SubjectEdition subjectEdition);

  // my grades: every edition's assignments in one select
  List<Assignment> findBySubjectEditionIn(Collection<SubjectEdition> subjectEditions);

  Optional<Assignment> findByIdAndSubjectEditionId(Long id, Long subjectEditionId);

  // generate groups: two regenerations at once would clash on the draft numbers, so the second one waits
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<Assignment> findLockedByIdAndSubjectEditionId(Long id, Long subjectEditionId);

  boolean existsBySubjectEditionAndNameIgnoreCase(SubjectEdition subjectEdition, String name);

  // edit: the same, leaving the assignment itself out
  boolean existsBySubjectEditionAndNameIgnoreCaseAndIdNot(SubjectEdition subjectEdition, String name, Long id);

  long countBySubjectEdition(SubjectEdition subjectEdition);

  @Query("select coalesce(sum(a.weight), 0) from Assignment a where a.subjectEdition = :subjectEdition")
  BigDecimal sumWeightBySubjectEdition(SubjectEdition subjectEdition);

  // edit: the weight the other assignments already take
  @Query("select coalesce(sum(a.weight), 0) from Assignment a where a.subjectEdition = :subjectEdition"
      + " and a.id <> :except")
  BigDecimal sumWeightBySubjectEditionExcept(SubjectEdition subjectEdition, Long except);

  // once it's graded, has groups or has evaluation sessions it stays as it is
  String IN_USE = "(exists (select 1 from Grade g where g.assignment = a)"
      + " or exists (select 1 from Group gr where gr.assignment = a)"
      + " or exists (select 1 from EvaluationSession s where s.assignment = a))";

  // edit and delete
  @Query("select count(a) > 0 from Assignment a where a = :assignment and " + IN_USE)
  boolean isInUse(Assignment assignment);

  // the grade sheet: the edition's assignments in use, in one select
  @Query("select a.id from Assignment a where a.subjectEdition = :subjectEdition and " + IN_USE)
  Set<Long> findInUseIds(SubjectEdition subjectEdition);

  // the calendar (#357): the editions' assignments dated from..to, both included
  @Query("select a from Assignment a join fetch a.subjectEdition e join fetch e.subject"
      + " where e in :editions and a.date between :from and :to order by a.date")
  List<Assignment> findOfEditionsBetween(Collection<SubjectEdition> editions, LocalDate from, LocalDate to);

}
