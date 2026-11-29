package com.studymatch.repositories;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.studymatch.enums.ScheduleStatus;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Schedule;

public interface ScheduleRepository extends JpaRepository<Schedule, Long> {

  Optional<Schedule> findByAcademicYearAndSemesterAndStatus(AcademicYear academicYear, int semester,
      ScheduleStatus status);

}
