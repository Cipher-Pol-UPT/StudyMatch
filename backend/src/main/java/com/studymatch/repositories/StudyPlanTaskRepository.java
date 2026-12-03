package com.studymatch.repositories;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import com.studymatch.models.StudyPlanTask;

import jakarta.persistence.LockModeType;

public interface StudyPlanTaskRepository extends JpaRepository<StudyPlanTask, Long> {

  List<StudyPlanTask> findByStudentNumberOrderByPlannedForAscIdAsc(Long studentNumber);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<StudyPlanTask> findByIdAndStudentNumber(Long id, Long studentNumber);
}
