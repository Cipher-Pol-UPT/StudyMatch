package com.studymatch.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.studymatch.dtos.TutorBadgeDTO;
import com.studymatch.dtos.TutorSubjectDTO;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.ModelTestData;
import com.studymatch.models.Student;
import com.studymatch.models.TutorRole;
import com.studymatch.repositories.TutorRoleRepository;

class TutorRoleServiceTest {

  private TutorRoleRepository tutorRoleRepository;
  private RatingService ratingService;
  private TutorRoleService tutorRoleService;

  private Student tutor;

  @BeforeEach
  void setUp() {
    tutorRoleRepository = mock(TutorRoleRepository.class);
    ratingService = mock(RatingService.class);
    tutorRoleService = new TutorRoleService(tutorRoleRepository, ratingService);

    tutor = ModelTestData.student("Test Tutor");
  }

  @Test
  @DisplayName("A tutor badge shows the subject and its id, the average rating and the number of ratings")
  void tutorBadgeShowsSubjectAndRating() {
    // Arrange
    TutorRole tutorRole = ModelTestData.tutorRole(tutor);
    ReflectionTestUtils.setField(tutorRole.getSubject(), "id", 7L);
    when(tutorRoleRepository.findByStudent(tutor)).thenReturn(List.of(tutorRole));
    when(ratingService.getAverageStars(tutorRole)).thenReturn(4.0);
    when(ratingService.countRatings(tutorRole)).thenReturn(3L);

    // Act
    List<TutorBadgeDTO> badges = tutorRoleService.getTutorBadges(tutor);

    // Assert
    assertEquals(1, badges.size());
    assertEquals("Test Subject", badges.get(0).subject());
    assertEquals(7L, badges.get(0).subjectId());
    assertEquals(4.0, badges.get(0).averageRating());
    assertEquals(3, badges.get(0).ratingCount());
  }

  @Test
  @DisplayName("A tutor badge without ratings has no average")
  void tutorBadgeWithoutRatingsHasNoAverage() {
    // Arrange
    TutorRole tutorRole = ModelTestData.tutorRole(tutor);
    when(tutorRoleRepository.findByStudent(tutor)).thenReturn(List.of(tutorRole));
    when(ratingService.getAverageStars(tutorRole)).thenReturn(null);
    when(ratingService.countRatings(tutorRole)).thenReturn(0L);

    // Act
    TutorBadgeDTO badge = tutorRoleService.getTutorBadges(tutor).get(0);

    // Assert
    assertNull(badge.averageRating());
    assertEquals(0, badge.ratingCount());
  }

  @Test
  @DisplayName("A student who isn't a tutor has no tutor badges")
  void studentWithoutTutorRolesHasNoBadges() {
    // Act
    List<TutorBadgeDTO> badges = tutorRoleService.getTutorBadges(tutor);

    // Assert
    assertTrue(badges.isEmpty());
  }

  @Test
  @DisplayName("Many students' badges come back by student number, rated or not, and a non-tutor has none (#659)")
  void tutorBadgesOfManyStudents() {
    // Arrange
    ReflectionTestUtils.setField(tutor, "number", 1L);
    Student other = ModelTestData.student("Other Student");
    ReflectionTestUtils.setField(other, "number", 2L);
    TutorRole rated = ModelTestData.tutorRole(tutor);
    ReflectionTestUtils.setField(rated, "id", 10L);
    TutorRole unrated = ModelTestData.tutorRole(tutor);
    ReflectionTestUtils.setField(unrated, "id", 11L);
    // two subjects with the same name, told apart by their id (#711)
    ReflectionTestUtils.setField(rated.getSubject(), "id", 3L);
    ReflectionTestUtils.setField(unrated.getSubject(), "id", 4L);
    List<Student> students = List.of(tutor, other);
    List<TutorRole> roles = List.of(rated, unrated);
    when(tutorRoleRepository.findWithSubjectByStudentIn(students)).thenReturn(roles);
    when(ratingService.getAverageStars(roles)).thenReturn(Map.of(10L, 4.5));
    when(ratingService.countRatings(roles)).thenReturn(Map.of(10L, 2L));

    // Act
    Map<Long, List<TutorBadgeDTO>> badges = tutorRoleService.getTutorBadges(students);

    // Assert
    assertEquals(Set.of(1L), badges.keySet());
    assertEquals(List.of(new TutorBadgeDTO("Test Subject", 3L, 4.5, 2), new TutorBadgeDTO("Test Subject", 4L, null, 0)),
        badges.get(1L));
  }

  @Test
  @DisplayName("No students means no query and no badges (#659)")
  void noStudentsNoBadges() {
    // Act + Assert
    assertTrue(tutorRoleService.getTutorBadges(List.<Student>of()).isEmpty());
    verifyNoInteractions(tutorRoleRepository, ratingService);
  }

  @Test
  @DisplayName("The tutor role of a student in a subject they tutor is found")
  void getsTutorRoleOfSubject() {
    // Arrange
    TutorRole tutorRole = ModelTestData.tutorRole(tutor);
    when(tutorRoleRepository.findByStudentNumberAndSubjectId(1L, 10L)).thenReturn(Optional.of(tutorRole));

    // Act
    TutorRole found = tutorRoleService.getByStudentAndSubject(1L, 10L);

    // Assert
    assertSame(tutorRole, found);
  }

  @Test
  @DisplayName("A student who doesn't tutor the subject gets ACCESS_DENIED")
  void notTutorOfSubjectIsDenied() {
    // Arrange
    when(tutorRoleRepository.findByStudentNumberAndSubjectId(1L, 10L)).thenReturn(Optional.empty());

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> tutorRoleService.getByStudentAndSubject(1L, 10L));

    // Assert
    assertEquals(ErrorCode.ACCESS_DENIED, e.getCode());
  }

  // subjects a tutor can pick (create StudyRoom)

  @Test
  @DisplayName("Each tutor role becomes its subject's id and name, in the order the repository sorted them")
  void tutoredSubjects() {
    // Arrange
    TutorRole tutorRole = ModelTestData.tutorRole(tutor);
    ReflectionTestUtils.setField(tutorRole.getSubject(), "id", 7L);
    when(tutorRoleRepository.findByStudentNumberOrderBySubjectNameAsc(50001L)).thenReturn(List.of(tutorRole));

    // Act
    List<TutorSubjectDTO> subjects = tutorRoleService.getTutoredSubjects(50001L);

    // Assert
    assertEquals(List.of(new TutorSubjectDTO(7L, "Test Subject")), subjects);
  }

  @Test
  @DisplayName("A student who doesn't tutor anything gets an empty list")
  void noTutoredSubjects() {
    // Arrange
    when(tutorRoleRepository.findByStudentNumberOrderBySubjectNameAsc(50001L)).thenReturn(List.of());

    // Act + Assert
    assertTrue(tutorRoleService.getTutoredSubjects(50001L).isEmpty());
  }

}
