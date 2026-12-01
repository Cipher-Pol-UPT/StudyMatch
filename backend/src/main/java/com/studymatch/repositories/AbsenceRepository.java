package com.studymatch.repositories;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.studymatch.models.Absence;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Lesson;

public interface AbsenceRepository extends JpaRepository<Absence, Long> {

  long countByEnrolmentAndJustifiedFalseAndLesson_ClassSection(Enrolment enrolment, ClassSection classSection);

  interface EnrolmentCount {
    Long getEnrolmentId();

    long getAbsences();
  }

  // grouping evidence: the same count for many enrolments in the database; one without absences isn't there
  @Query("select a.enrolment.id as enrolmentId, count(a) as absences from Absence a where a.enrolment in :enrolments"
      + " and a.justified = false and a.lesson.classSection = a.enrolment.classSection group by a.enrolment.id")
  List<EnrolmentCount> countUnjustifiedByEnrolments(Collection<Enrolment> enrolments);

  List<Absence> findByLesson(Lesson lesson);

  List<Absence> findByEnrolmentInAndJustifiedFalse(Collection<Enrolment> enrolments);

  void deleteByLesson(Lesson lesson);

}
