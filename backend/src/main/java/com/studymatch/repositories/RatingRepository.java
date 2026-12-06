package com.studymatch.repositories;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.studymatch.dtos.PendingTutorRatingDTO;
import com.studymatch.models.Participation;
import com.studymatch.models.Rating;
import com.studymatch.models.TutorRole;

public interface RatingRepository extends JpaRepository<Rating, Long> {

  // one average per student who rated, so rating many times doesn't weigh more
  @Query("""
      SELECT AVG(r.stars) FROM Rating r
      WHERE r.participation.studyRoom.tutorRole = :tutorRole
      GROUP BY r.participation.student""")
  List<Double> findAverageStarsPerStudent(@Param("tutorRole") TutorRole tutorRole);

  long countByParticipation_StudyRoom_TutorRole(TutorRole tutorRole);

  interface RoleStars {
    Long getRoleId();

    Double getStars();
  }

  // see decided tutor applications (#659): the same per-student averages for many tutor roles in one select
  @Query("""
      SELECT r.participation.studyRoom.tutorRole.id AS roleId, AVG(r.stars) AS stars FROM Rating r
      WHERE r.participation.studyRoom.tutorRole IN :tutorRoles
      GROUP BY r.participation.studyRoom.tutorRole.id, r.participation.student""")
  List<RoleStars> findAverageStarsPerStudentIn(@Param("tutorRoles") Collection<TutorRole> tutorRoles);

  interface RoleCount {
    Long getRoleId();

    long getRatings();
  }

  // see decided tutor applications (#659): how many ratings each of these tutor roles has, in one select
  @Query("""
      SELECT r.participation.studyRoom.tutorRole.id AS roleId, COUNT(r) AS ratings FROM Rating r
      WHERE r.participation.studyRoom.tutorRole IN :tutorRoles
      GROUP BY r.participation.studyRoom.tutorRole.id""")
  List<RoleCount> countByTutorRoleIn(@Param("tutorRoles") Collection<TutorRole> tutorRoles);

  boolean existsByParticipation(Participation participation);

  @Query("""
      SELECT new com.studymatch.dtos.PendingTutorRatingDTO(
        room.id, subject.name, tutor.name, room.endsAt)
      FROM Participation p
      JOIN p.studyRoom room
      JOIN room.tutorRole tutorRole
      JOIN tutorRole.subject subject
      JOIN tutorRole.student tutor
      WHERE p.student.number = :studentNumber AND p.attended = true
        AND room.endsAt BETWEEN :cutoff AND :now
        AND NOT EXISTS (SELECT r.id FROM Rating r WHERE r.participation = p)
      ORDER BY room.endsAt, room.id
      """)
  List<PendingTutorRatingDTO> findPendingRatings(@Param("studentNumber") Long studentNumber,
      @Param("cutoff") LocalDateTime cutoff, @Param("now") LocalDateTime now);

  List<Rating> findByParticipation_StudyRoom_TutorRole_Student_NumberOrderByRatedAtDesc(Long tutorNumber);

}
