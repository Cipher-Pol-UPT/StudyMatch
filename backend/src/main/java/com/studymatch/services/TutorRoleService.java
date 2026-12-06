package com.studymatch.services;

import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import com.studymatch.dtos.TutorBadgeDTO;
import com.studymatch.dtos.TutorSubjectDTO;
import com.studymatch.enums.Achievement.SubjectRating;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.Student;
import com.studymatch.models.TutorRole;
import com.studymatch.repositories.TutorRoleRepository;

@Service
public class TutorRoleService {

  private final TutorRoleRepository tutorRoleRepository;
  private final RatingService ratingService;

  public TutorRoleService(TutorRoleRepository tutorRoleRepository, RatingService ratingService) {
    this.tutorRoleRepository = tutorRoleRepository;
    this.ratingService = ratingService;
  }

  public List<TutorBadgeDTO> getTutorBadges(Student student) {
    return tutorRoleRepository.findByStudent(student).stream()
        .map(this::toTutorBadge)
        .toList();
  }

  // see decided tutor applications (#659): every applicant's badges by student number, in three selects however
  // many there are. A student who tutors nothing has no entry
  public Map<Long, List<TutorBadgeDTO>> getTutorBadges(Collection<Student> students) {
    if (students.isEmpty()) {
      return Map.of();
    }
    List<TutorRole> roles = tutorRoleRepository.findWithSubjectByStudentIn(students);
    Map<Long, Double> stars = ratingService.getAverageStars(roles);
    Map<Long, Long> counts = ratingService.countRatings(roles);
    return roles.stream().collect(Collectors.groupingBy(role -> role.getStudent().getNumber(),
        Collectors.mapping(role -> new TutorBadgeDTO(role.getSubject().getName(), role.getSubject().getId(),
            stars.get(role.getId()), counts.getOrDefault(role.getId(), 0L)), Collectors.toList())));
  }

  // certificates: the subject with the best rating, empty if nobody rated them yet
  public Optional<TutorBadgeDTO> getBestRatedSubject(Student student) {
    return getTutorBadges(student).stream()
        .filter(badge -> badge.averageRating() != null)
        .max(Comparator.comparing(TutorBadgeDTO::averageRating));
  }

  // create StudyRoom: the subjects a tutor can pick, empty for students who don't tutor anything
  public List<TutorSubjectDTO> getTutoredSubjects(Long studentNumber) {
    return tutorRoleRepository.findByStudentNumberOrderBySubjectNameAsc(studentNumber).stream()
        .map(TutorSubjectDTO::from)
        .toList();
  }

  // a student who doesn't tutor the subject can't act as its tutor
  public TutorRole getByStudentAndSubject(Long studentNumber, Long subjectId) {
    return tutorRoleRepository.findByStudentNumberAndSubjectId(studentNumber, subjectId)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.ACCESS_DENIED));
  }

  // apply for tutoring (#41): whether the student already tutors the subject
  public boolean hasTutorRole(Long studentNumber, Long subjectId) {
    return tutorRoleRepository.findByStudentNumberAndSubjectId(studentNumber, subjectId).isPresent();
  }

  // approve tutor application (#81): persist the role an approved application creates
  public TutorRole save(TutorRole tutorRole) {
    return tutorRoleRepository.save(tutorRole);
  }

  // achievements: the rating of each subject the student tutors
  public List<SubjectRating> getSubjectRatings(Student student) {
    return tutorRoleRepository.findByStudent(student).stream()
        .map(ratingService::getSubjectRating)
        .toList();
  }

  private TutorBadgeDTO toTutorBadge(TutorRole tutorRole) {
    return new TutorBadgeDTO(tutorRole.getSubject().getName(), tutorRole.getSubject().getId(),
        ratingService.getAverageStars(tutorRole),
        ratingService.countRatings(tutorRole));
  }

}
