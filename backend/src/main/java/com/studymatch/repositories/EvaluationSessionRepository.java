package com.studymatch.repositories;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.studymatch.models.Assignment;
import com.studymatch.models.EvaluationSession;
import com.studymatch.models.Room;
import com.studymatch.models.SubjectEdition;

public interface EvaluationSessionRepository extends JpaRepository<EvaluationSession, Long> {

  // the calendar (#357): a student's sessions that share part of [from, to)
  @Query("select s from EvaluationSession s join fetch s.assignment a join fetch a.subjectEdition e"
      + " join fetch e.subject join fetch s.room join s.students st where st.number = :studentNumber"
      + " and s.startsAt < :to and s.endsAt > :from order by s.startsAt")
  List<EvaluationSession> findOfStudentBetween(Long studentNumber, LocalDateTime from, LocalDateTime to);

  // the calendar (#357): the sessions of some editions' assignments that share part of [from, to)
  @Query("select s from EvaluationSession s join fetch s.assignment a join fetch a.subjectEdition e"
      + " join fetch e.subject join fetch s.room where e in :editions"
      + " and s.startsAt < :to and s.endsAt > :from order by s.startsAt")
  List<EvaluationSession> findOfEditionsBetween(Collection<SubjectEdition> editions, LocalDateTime from,
      LocalDateTime to);

  @EntityGraph(attributePaths = { "room", "students" })
  List<EvaluationSession> findByAssignmentOrderByStartsAtAscRoom_CodeAsc(Assignment assignment);

  Optional<EvaluationSession> findByIdAndAssignment(Long id, Assignment assignment);

  // except is the session being changed or moved out of, 0 for a new one since ids start at 1
  @Query("select count(s) > 0 from EvaluationSession s where s.room = :room and s.id <> :except"
      + " and s.startsAt < :endsAt and s.endsAt > :startsAt")
  boolean roomTaken(Room room, LocalDateTime startsAt, LocalDateTime endsAt, Long except);

  // presentation sessions: what could clash with a slot from..to, in the room or with one of these students
  @EntityGraph(attributePaths = { "room", "students" })
  @Query("select s from EvaluationSession s where s.startsAt < :to and s.endsAt > :from and (s.room = :room"
      + " or exists (select 1 from EvaluationSession o join o.students st where o = s and st.number in :numbers))")
  List<EvaluationSession> findClashing(Room room, Collection<Long> numbers, LocalDateTime from, LocalDateTime to);

  // GR14: the students already in a session of this assignment, or in any evaluation at that time
  @Query("select distinct st.number from EvaluationSession s join s.students st where st.number in :numbers"
      + " and s.id <> :except"
      + " and (s.assignment = :assignment or (s.startsAt < :endsAt and s.endsAt > :startsAt))"
      + " order by st.number")
  List<Long> findBusyStudents(Assignment assignment, LocalDateTime startsAt, LocalDateTime endsAt,
      Collection<Long> numbers, Long except);

  // a room's week, with the assignment and subject it shows
  @Query("select s from EvaluationSession s join fetch s.assignment a join fetch a.subjectEdition e"
      + " join fetch e.subject where s.room = :room and s.startsAt >= :from and s.startsAt < :to order by s.startsAt")
  List<EvaluationSession> findOfRoomBetween(Room room, LocalDateTime from, LocalDateTime to);

}
