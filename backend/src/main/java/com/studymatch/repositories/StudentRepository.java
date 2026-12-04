package com.studymatch.repositories;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import com.studymatch.models.Student;

import jakarta.persistence.LockModeType;

// the specification part is for View Students, where any mix of filters can be on or off
public interface StudentRepository extends JpaRepository<Student, Long>, JpaSpecificationExecutor<Student> {

  List<Student> findByPersonalityProfileIsNotNull();

  // Serialize mission awards and store debits for the same wallet, even before its first ledger entry.
  // Also serializes profile link saves (#547), so two at once each replace the whole map.
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select s from Student s where s.number = :number")
  Optional<Student> findLockedByNumber(Long number);

}
