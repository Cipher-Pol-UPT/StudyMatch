package com.studymatch.repositories;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import com.studymatch.dtos.LessonOverlapDTO;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Lesson;
import com.studymatch.models.Room;
import com.studymatch.models.Teacher;

public interface LessonRepository extends JpaRepository<Lesson, Long> {

  // the calendar (#357): the lessons of some class sections in a period, published or made by hand
  @Query("select l from Lesson l join fetch l.classSection c join fetch c.subjectEdition e join fetch e.subject"
      + " left join fetch l.room where c in :classSections"
      + " and l.startsAt >= :from and l.startsAt < :to order by l.startsAt")
  List<Lesson> findOfSectionsBetween(Collection<ClassSection> classSections, LocalDateTime from,
      LocalDateTime to);

  long countByClassSectionAndStartsAtLessThanEqual(ClassSection classSection, LocalDateTime now);

  interface ClassCount {
    Long getClassSectionId();

    long getLessons();
  }

  // grouping evidence: the same count for many classes in the database; a class without lessons isn't there
  @Query("select l.classSection.id as classSectionId, count(l) as lessons from Lesson l"
      + " where l.classSection in :classSections and l.startsAt <= :now group by l.classSection.id")
  List<ClassCount> countByClassSections(Collection<ClassSection> classSections, LocalDateTime now);

  List<Lesson> findByClassSectionInAndStartsAtLessThanEqual(Collection<ClassSection> classSections,
      LocalDateTime now);

  Optional<Lesson> findByClassSectionAndStartsAt(ClassSection classSection, LocalDateTime startsAt);

  @EntityGraph(attributePaths = "room")
  List<Lesson> findByClassSectionAndStartsAtLessThanEqualOrderByStartsAtDesc(ClassSection classSection,
      LocalDateTime now);

  // Move a Class (#349): a class's lessons from..to that nobody took attendance in, the ones that can move
  @Query("select l from Lesson l where l.classSection = :classSection and l.startsAt >= :from and l.startsAt < :to"
      + " and not exists (select a from Absence a where a.lesson = l)")
  List<Lesson> findWithoutAbsencesBetween(ClassSection classSection, LocalDateTime from, LocalDateTime to);

  // the year's lessons starting from..to, one delete. a lesson with absences stays
  @Modifying
  @Query("delete from Lesson l where l.startsAt >= :from and l.startsAt < :to"
      + " and l.classSection in (select c from ClassSection c where c.subjectEdition.academicYear = :year)"
      + " and not exists (select a from Absence a where a.lesson = l)")
  int deleteOfYearBetween(AcademicYear year, LocalDateTime from, LocalDateTime to);

  // a room is taken at a time: timetabled lessons have an end and a room, seeded history has an end and a room
  // unless its type ran out, and only the ones made for attendance have neither and never clash
  boolean existsByRoomAndStartsAtLessThanAndEndsAtGreaterThan(Room room, LocalDateTime endsAt,
      LocalDateTime startsAt);

  List<Lesson> findByRoomAndStartsAtLessThanAndEndsAtGreaterThan(Room room, LocalDateTime to, LocalDateTime from);

  // the students' lessons between startsAt and endsAt, in any subject they're enrolled in
  @Query("select new com.studymatch.dtos.LessonOverlapDTO(st.number, st.name, sub.name, cs.code, l.startsAt, l.endsAt)"
      + " from Lesson l join l.classSection cs join cs.subjectEdition se join se.subject sub,"
      + " Enrolment e join e.student st"
      + " where e.classSection = cs and st.number in :numbers and l.endsAt is not null"
      + " and l.startsAt < :endsAt and l.endsAt > :startsAt"
      + " order by st.number, l.startsAt")
  List<LessonOverlapDTO> findOverlaps(Collection<Long> numbers, LocalDateTime startsAt, LocalDateTime endsAt);

  // timetables (#359): a week of published lessons, the ones with an end, with what the page shows in the same select
  String WEEK = "select l from Lesson l join fetch l.classSection c join fetch c.subjectEdition e join fetch e.subject"
      + " left join fetch c.teacher left join fetch l.room"
      + " where l.endsAt is not null and l.startsAt >= :from and l.startsAt < :to";

  @Query(WEEK + " and c = :classSection order by l.startsAt")
  List<Lesson> findWeekOfClassSection(ClassSection classSection, LocalDateTime from, LocalDateTime to);

  @Query(WEEK + " and c.teacher = :teacher order by l.startsAt")
  List<Lesson> findWeekOfTeacher(Teacher teacher, LocalDateTime from, LocalDateTime to);

  @Query(WEEK + " and l.room = :room order by l.startsAt")
  List<Lesson> findWeekOfRoom(Room room, LocalDateTime from, LocalDateTime to);

}
