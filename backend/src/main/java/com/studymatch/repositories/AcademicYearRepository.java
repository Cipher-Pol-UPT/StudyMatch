package com.studymatch.repositories;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import com.studymatch.models.AcademicYear;

import jakarta.persistence.LockModeType;

public interface AcademicYearRepository extends JpaRepository<AcademicYear, Integer> {

  List<AcademicYear> findAllByOrderByStartYearDesc();

  Optional<AcademicYear> findFirstByOrderByStartYearDesc();

  // publish schedule: two publishes, or one and new semester dates, wait for each other
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<AcademicYear> findLockedByStartYear(int startYear);

}
