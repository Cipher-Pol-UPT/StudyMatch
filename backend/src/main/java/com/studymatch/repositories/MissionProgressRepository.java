package com.studymatch.repositories;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import com.studymatch.enums.Mission;
import com.studymatch.models.MissionProgress;

public interface MissionProgressRepository extends JpaRepository<MissionProgress, Long> {

  Optional<MissionProgress> findByStudentNumberAndMissionAndPeriodStart(Long studentNumber, Mission mission,
      LocalDate periodStart);

  @EntityGraph(attributePaths = "days")
  List<MissionProgress> findByStudentNumberAndPeriodStartIn(Long studentNumber, Collection<LocalDate> periods);

  long countByStudentNumberAndPeriodStartAndMissionInAndCompletedAtIsNotNull(Long studentNumber,
      LocalDate periodStart, Collection<Mission> missions);
}
