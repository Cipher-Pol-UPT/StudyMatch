package com.studymatch.repositories;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import com.studymatch.enums.MoveRequestStatus;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.ClassSection;
import com.studymatch.models.MoveRequest;

import jakarta.persistence.LockModeType;

public interface MoveRequestRepository extends JpaRepository<MoveRequest, Long> {

  // the Schedule page's list, oldest first, with what it shows in the same select
  @Query("select r from MoveRequest r join fetch r.classSection c join fetch c.subjectEdition e join fetch e.subject"
      + " join fetch r.teacher where r.academicYear = :year and r.semester = :semester and r.status = :status"
      + " order by r.createdAt, r.id")
  List<MoveRequest> findOfSemester(AcademicYear year, int semester, MoveRequestStatus status);

  boolean existsByClassSectionAndSessionAndStatus(ClassSection classSection, int session, MoveRequestStatus status);

  // two Staff deciding at once: the second waits and finds it closed
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<MoveRequest> findLockedById(Long id);

}
