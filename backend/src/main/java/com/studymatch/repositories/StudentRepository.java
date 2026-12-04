package com.studymatch.repositories;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;

import com.studymatch.models.Student;

import jakarta.persistence.LockModeType;

// the specification part is for View Students, where any mix of filters can be on or off
public interface StudentRepository extends JpaRepository<Student, Long>, JpaSpecificationExecutor<Student> {

  List<Student> findByPersonalityProfileIsNotNull();

  // replace the profile links (#547): two saves at once go one after the other, each over the whole map
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<Student> findLockedByNumber(Long number);

}
