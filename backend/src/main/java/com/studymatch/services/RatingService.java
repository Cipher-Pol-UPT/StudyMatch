package com.studymatch.services;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.OptionalDouble;
import java.util.stream.Collectors;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.PendingTutorRatingDTO;
import com.studymatch.dtos.RateTutorRequestDTO;
import com.studymatch.dtos.RatingDTO;
import com.studymatch.enums.Achievement.SubjectRating;
import com.studymatch.enums.Mission.Action;
import com.studymatch.events.MissionActivityEvent;
import com.studymatch.events.TutorActivityEvent;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.Participation;
import com.studymatch.models.Rating;
import com.studymatch.models.TutorRole;
import com.studymatch.repositories.RatingRepository;

@Service
public class RatingService {

  private final RatingRepository ratingRepository;
  private final ParticipationService participationService;
  private final ApplicationEventPublisher eventPublisher;

  public RatingService(RatingRepository ratingRepository, ParticipationService participationService,
      ApplicationEventPublisher eventPublisher) {
    this.ratingRepository = ratingRepository;
    this.participationService = participationService;
    this.eventPublisher = eventPublisher;
  }

  @Transactional(readOnly = true)
  public List<PendingTutorRatingDTO> listPendingRatings(Long studentNumber) {
    LocalDateTime now = LocalDateTime.now();
    return ratingRepository.findPendingRatings(studentNumber, now.minusDays(Rating.RATING_WINDOW_DAYS), now);
  }

  // the model checks the attendance was confirmed and it's within 7 days of the end
  @Transactional
  public RatingDTO rate(Long studyRoomId, Long studentNumber, RateTutorRequestDTO request) {
    Participation participation = participationService.getParticipation(studyRoomId, studentNumber);
    if (ratingRepository.existsByParticipation(participation)) {
      throw new StudyMatchException(ErrorCode.ROOM_ALREADY_RATED);
    }
    String comment = request.comment() == null || request.comment().isBlank() ? null : request.comment().strip();
    Rating rating = new Rating(participation, request.stars(), comment);
    // two ratings sent at the same time both pass the check above, the unique participation stops the second
    try {
      rating = ratingRepository.saveAndFlush(rating);
    } catch (DataIntegrityViolationException e) {
      throw new StudyMatchException(ErrorCode.ROOM_ALREADY_RATED);
    }
    eventPublisher.publishEvent(new TutorActivityEvent(rating.getTutorRole().getStudent()));
    eventPublisher.publishEvent(new MissionActivityEvent(studentNumber, Action.TUTOR_RATED));
    return RatingDTO.from(rating);
  }

  // the average of each student's average, so one student rating many times counts once. null with no ratings
  public Double getAverageStars(TutorRole tutorRole) {
    return average(ratingRepository.findAverageStarsPerStudent(tutorRole));
  }

  // achievements: the same average, and how many different students it's from
  public SubjectRating getSubjectRating(TutorRole tutorRole) {
    List<Double> perStudent = ratingRepository.findAverageStarsPerStudent(tutorRole);
    return new SubjectRating(average(perStudent), perStudent.size());
  }

  private static Double average(List<Double> perStudent) {
    OptionalDouble average = perStudent.stream().mapToDouble(Double::doubleValue).average();
    return average.isPresent() ? average.getAsDouble() : null;
  }

  public long countRatings(TutorRole tutorRole) {
    return ratingRepository.countByParticipation_StudyRoom_TutorRole(tutorRole);
  }

  // see decided tutor applications (#659): getAverageStars for many roles at once, by role id. A role nobody rated
  // has no entry
  public Map<Long, Double> getAverageStars(Collection<TutorRole> tutorRoles) {
    if (tutorRoles.isEmpty()) {
      return Map.of();
    }
    return ratingRepository.findAverageStarsPerStudentIn(tutorRoles).stream()
        .collect(Collectors.groupingBy(RatingRepository.RoleStars::getRoleId,
            Collectors.averagingDouble(RatingRepository.RoleStars::getStars)));
  }

  // see decided tutor applications (#659): countRatings for many roles at once, by role id
  public Map<Long, Long> countRatings(Collection<TutorRole> tutorRoles) {
    if (tutorRoles.isEmpty()) {
      return Map.of();
    }
    return ratingRepository.countByTutorRoleIn(tutorRoles).stream()
        .collect(Collectors.toMap(RatingRepository.RoleCount::getRoleId, RatingRepository.RoleCount::getRatings));
  }

  // public, shown on the tutor's profile, newest first
  @Transactional(readOnly = true)
  public List<RatingDTO> listRatings(Long tutorNumber) {
    return ratingRepository.findByParticipation_StudyRoom_TutorRole_Student_NumberOrderByRatedAtDesc(tutorNumber)
        .stream()
        .map(RatingDTO::from)
        .toList();
  }

}
