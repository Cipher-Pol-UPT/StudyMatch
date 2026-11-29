package com.studymatch.repositories;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import com.studymatch.models.AcademicYear;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Lesson;

public interface LessonRepository extends JpaRepository<Lesson, Long> {

  long countByClassSectionAndStartsAtLessThanEqual(ClassSection classSection, LocalDateTime now);

  List<Lesson> findByClassSectionInAndStartsAtLessThanEqual(Collection<ClassSection> classSections,
      LocalDateTime now);

  Optional<Lesson> findByClassSectionAndStartsAt(ClassSection classSection, LocalDateTime startsAt);

  @EntityGraph(attributePaths = "room")
  List<Lesson> findByClassSectionAndStartsAtLessThanEqualOrderByStartsAtDesc(ClassSection classSection,
      LocalDateTime now);

  // the year's lessons starting from..to, one delete. a lesson with absences stays
  @Modifying
  @Query("delete from Lesson l where l.startsAt >= :from and l.startsAt < :to"
      + " and l.classSection in (select c from ClassSection c where c.subjectEdition.academicYear = :year)"
      + " and not exists (select a from Absence a where a.lesson = l)")
  int deleteOfYearBetween(AcademicYear year, LocalDateTime from, LocalDateTime to);

}
