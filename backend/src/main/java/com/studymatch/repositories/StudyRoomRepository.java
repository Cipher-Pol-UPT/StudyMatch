package com.studymatch.repositories;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import com.studymatch.models.StudyRoom;

import jakarta.persistence.LockModeType;

// the specification part is for View StudyRooms, where any mix of filters can be on or off
public interface StudyRoomRepository extends JpaRepository<StudyRoom, Long>, JpaSpecificationExecutor<StudyRoom> {

  // one query for the calendar rows instead of one per room for the tutor role, subject, student and participations
  @Override
  @EntityGraph(attributePaths = { "tutorRole.subject", "tutorRole.student", "participations" })
  List<StudyRoom> findAll(Specification<StudyRoom> spec, Sort sort);

  // join StudyRoom (#45): lock the room so two students can't both take the last place
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<StudyRoom> findLockedById(Long id);

  // rooms the tutor hosts (in any subject) that share part of the [startsAt, endsAt) interval
  @Query("""
      select r from StudyRoom r
      where r.tutorRole.student.number = :tutorNumber
        and r.status <> com.studymatch.enums.StudyRoomStatus.CANCELLED
        and r.startsAt < :endsAt and r.endsAt > :startsAt
      order by r.startsAt""")
  List<StudyRoom> findOverlapping(Long tutorNumber, LocalDateTime startsAt, LocalDateTime endsAt);

  // join StudyRoom (#45): the student's other joined rooms that share part of the [startsAt, endsAt) interval
  @Query("""
      select p.studyRoom from Participation p
      where p.student.number = :studentNumber
        and p.studyRoom.id <> :roomId
        and p.studyRoom.status <> com.studymatch.enums.StudyRoomStatus.CANCELLED
        and p.studyRoom.startsAt < :endsAt and p.studyRoom.endsAt > :startsAt
      order by p.studyRoom.startsAt""")
  List<StudyRoom> findJoinedOverlapping(Long studentNumber, Long roomId, LocalDateTime startsAt, LocalDateTime endsAt);

  // the tutor's rooms that can still be cancelled: open and not started yet
  @Query("""
      select r from StudyRoom r
      where r.tutorRole.student.number = :tutorNumber
        and r.status = com.studymatch.enums.StudyRoomStatus.SCHEDULED
        and r.startsAt > :now""")
  List<StudyRoom> findUpcoming(Long tutorNumber, LocalDateTime now);

  // blocking a tutor: the same rooms with who joined them, so telling them is one select and not one per room
  @Query("""
      select distinct r from StudyRoom r
        left join fetch r.participations p left join fetch p.student
      where r.tutorRole.student.number = :tutorNumber
        and r.status = com.studymatch.enums.StudyRoomStatus.SCHEDULED
        and r.startsAt > :now""")
  List<StudyRoom> findUpcomingWithParticipants(Long tutorNumber, LocalDateTime now);

  // achievements: the tutor's rooms where at least minAttendees were confirmed as attending; cancelled rooms never count
  @Query("""
      select count(r) from StudyRoom r
      where r.tutorRole.student.number = :tutorNumber
        and r.status <> com.studymatch.enums.StudyRoomStatus.CANCELLED
        and (select count(p) from Participation p where p.studyRoom = r and p.attended = true) >= :minAttendees""")
  long countWithAttendees(Long tutorNumber, long minAttendees);

  // the calendar (#357): the rooms a student joined or hosts that share part of [from, to), cancelled ones left out
  @Query("""
      select r from StudyRoom r join fetch r.tutorRole t join fetch t.subject
      where r.status <> com.studymatch.enums.StudyRoomStatus.CANCELLED
        and r.startsAt < :to and r.endsAt > :from
        and (t.student.number = :studentNumber
          or exists (select p from Participation p where p.studyRoom = r and p.student.number = :studentNumber))
      order by r.startsAt""")
  List<StudyRoom> findOfStudentBetween(Long studentNumber, LocalDateTime from, LocalDateTime to);

}
