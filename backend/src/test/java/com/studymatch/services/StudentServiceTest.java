package com.studymatch.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.support.TransactionTemplate;

import com.studymatch.dtos.AchievementBadgeDTO;
import com.studymatch.dtos.PersonalityProfileDTO;
import com.studymatch.dtos.StatuteRequestDTO;
import com.studymatch.dtos.StudentProfileDTO;
import com.studymatch.dtos.StudentRecordDTO;
import com.studymatch.dtos.TutorBadgeDTO;
import com.studymatch.dtos.UpdateProfileRequestDTO;
import com.studymatch.enums.Achievement;
import com.studymatch.enums.Language;
import com.studymatch.enums.ProfileLink;
import com.studymatch.enums.StatuteType;
import com.studymatch.events.AcademicYearStartedEvent;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Admin;
import com.studymatch.models.ModelTestData;
import com.studymatch.models.PersonalityProfile;
import com.studymatch.models.Staff;
import com.studymatch.models.Student;
import com.studymatch.models.Teacher;
import com.studymatch.models.User;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.utils.EmailSender;

import jakarta.validation.Validator;

class StudentServiceTest {

  private static final Long STUDENT_NUMBER = 50001L;
  private static final Long OTHER_STUDENT_NUMBER = 50002L;
  private static final Long TEACHER_NUMBER = 50003L;
  private static final Long STAFF_NUMBER = 50004L;
  private static final Long ADMIN_NUMBER = 50005L;
  private static final String PNG_BANNER = "data:image/png;base64,iVBORw0KGgo=";
  private static final List<Integer> NEUTRAL_ANSWERS = Collections.nCopies(PersonalityProfile.QUESTION_COUNT, 3);

  private StudentRepository studentRepository;
  private EnrolmentService enrolmentService;
  private TutorRoleService tutorRoleService;
  private EarnedAchievementService earnedAchievementService;
  private StudentService studentService;

  private Student student;

  @BeforeEach
  void setUp() {
    studentRepository = mock(StudentRepository.class);
    enrolmentService = mock(EnrolmentService.class);
    tutorRoleService = mock(TutorRoleService.class);
    earnedAchievementService = mock(EarnedAchievementService.class);
    // the registration dependencies aren't used by these tests (see StudentRegistrationTest)
    studentService = new StudentService(studentRepository, enrolmentService, tutorRoleService,
        earnedAchievementService, mock(DegreeService.class), mock(UserService.class), mock(PasswordEncoder.class),
        mock(EmailSender.class), mock(Validator.class), mock(TransactionTemplate.class), "test.com");

    student = withNumber(ModelTestData.student("Test Student"), STUDENT_NUMBER);
    student.setLanguages(Set.of(Language.PORTUGUESE));
    student.setPersonalityProfile(new PersonalityProfile(0.8, 0.6, 0.4, 0.7, 0.3));
    when(studentRepository.findById(STUDENT_NUMBER)).thenReturn(Optional.of(student));
  }

  @Test
  @DisplayName("A student sees their whole profile")
  void studentSeesTheirWholeProfile() {
    // Act
    StudentProfileDTO profile = studentService.getProfile(STUDENT_NUMBER, student);

    // Assert
    assertEquals("Test Student", profile.name());
    assertNotNull(profile.privateProfile());
    assertEquals(1, profile.privateProfile().curricularYear());
    assertEquals(0.8, profile.privateProfile().personalityProfile().openness());
  }

  @Test
  @DisplayName("Another student sees only the public part")
  void anotherStudentSeesOnlyThePublicPart() {
    // Arrange
    Student otherStudent = withNumber(ModelTestData.student("Other Test Student"), OTHER_STUDENT_NUMBER);

    // Act
    StudentProfileDTO profile = studentService.getProfile(STUDENT_NUMBER, otherStudent);

    // Assert
    assertEquals("Test Student", profile.name());
    assertEquals(Set.of(Language.PORTUGUESE), profile.languages());
    assertNull(profile.privateProfile());
  }

  @Test
  @DisplayName("Staff see the whole profile")
  void staffSeeTheWholeProfile() {
    // Arrange
    Staff staff = withNumber(new Staff("staff@example.com", "staff@test.com", "Test Staff", "hash"), STAFF_NUMBER);

    // Act
    StudentProfileDTO profile = studentService.getProfile(STUDENT_NUMBER, staff);

    // Assert
    assertNotNull(profile.privateProfile());
  }

  @Test
  @DisplayName("An admin sees only the public part")
  void adminSeesOnlyThePublicPart() {
    // Arrange
    Admin admin = withNumber(new Admin("admin@example.com", "admin@test.com", "Test Admin", "hash"), ADMIN_NUMBER);

    // Act
    StudentProfileDTO profile = studentService.getProfile(STUDENT_NUMBER, admin);

    // Assert
    assertNull(profile.privateProfile());
  }

  @Test
  @DisplayName("A teacher of the student sees the whole profile")
  void theirTeacherSeesTheWholeProfile() {
    // Arrange
    Teacher teacher = withNumber(ModelTestData.teacher(), TEACHER_NUMBER);
    when(enrolmentService.isTaughtBy(student, TEACHER_NUMBER)).thenReturn(true);

    // Act
    StudentProfileDTO profile = studentService.getProfile(STUDENT_NUMBER, teacher);

    // Assert
    assertNotNull(profile.privateProfile());
  }

  @Test
  @DisplayName("A teacher who doesn't teach the student sees only the public part")
  void otherTeacherSeesOnlyThePublicPart() {
    // Arrange
    Teacher teacher = withNumber(ModelTestData.teacher(), TEACHER_NUMBER);
    when(enrolmentService.isTaughtBy(student, TEACHER_NUMBER)).thenReturn(false);

    // Act
    StudentProfileDTO profile = studentService.getProfile(STUDENT_NUMBER, teacher);

    // Assert
    assertNull(profile.privateProfile());
  }

  @Test
  @DisplayName("The private part shows the attendance and the academic history")
  void privatePartShowsAttendanceAndHistory() {
    // Arrange
    when(enrolmentService.getAttendanceRate(student)).thenReturn(75.0);
    when(enrolmentService.hasAcademicHistory(student)).thenReturn(true);

    // Act
    StudentProfileDTO profile = studentService.getProfile(STUDENT_NUMBER, student);

    // Assert
    assertEquals(75.0, profile.privateProfile().attendance());
    assertTrue(profile.privateProfile().hasAcademicHistory());
  }

  @Test
  @DisplayName("A student without academic history has no attendance")
  void noAcademicHistoryHasNoAttendance() {
    // Arrange
    when(enrolmentService.getAttendanceRate(student)).thenReturn(null);
    when(enrolmentService.hasAcademicHistory(student)).thenReturn(false);

    // Act
    StudentProfileDTO profile = studentService.getProfile(STUDENT_NUMBER, student);

    // Assert
    assertNull(profile.privateProfile().attendance());
    assertFalse(profile.privateProfile().hasAcademicHistory());
  }

  @Test
  @DisplayName("A student with an active special statute has no attendance (GR7)")
  void activeStatuteHasNoAttendance() {
    // Arrange
    student.assignStatute(StatuteType.WORKING_STUDENT, LocalDate.now().plusMonths(6));

    // Act
    StudentProfileDTO profile = studentService.getProfile(STUDENT_NUMBER, student);

    // Assert
    assertNull(profile.privateProfile().attendance());
    verify(enrolmentService, never()).getAttendanceRate(any());
  }

  @Test
  @DisplayName("The public part shows the tutor badges and the achievements")
  void publicPartShowsBadges() {
    // Arrange
    List<TutorBadgeDTO> tutorBadges = List.of(new TutorBadgeDTO("Test Subject", 7L, 4.0, 3));
    List<AchievementBadgeDTO> achievements = List.of(
        new AchievementBadgeDTO(Achievement.FIRST_STUDYROOM, LocalDateTime.of(2026, 10, 1, 12, 0)));
    when(tutorRoleService.getTutorBadges(student)).thenReturn(tutorBadges);
    when(earnedAchievementService.getAchievements(student)).thenReturn(achievements);
    Student otherStudent = withNumber(ModelTestData.student("Other Test Student"), OTHER_STUDENT_NUMBER);

    // Act
    StudentProfileDTO profile = studentService.getProfile(STUDENT_NUMBER, otherStudent);

    // Assert
    assertSame(tutorBadges, profile.tutorBadges());
    assertSame(achievements, profile.achievements());
  }

  @Test
  @DisplayName("An unknown student number throws NOT_FOUND")
  void unknownStudentThrowsNotFound() {
    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> studentService.getProfile(99999L, student));

    // Assert
    assertEquals(ErrorCode.NOT_FOUND, e.getCode());
  }

  @Test
  @DisplayName("Editing saves the banner, profile photo, about me, skills, interests and languages")
  void editingSavesTheEditableFields() {
    // Arrange
    UpdateProfileRequestDTO changes = new UpdateProfileRequestDTO(PNG_BANNER, PNG_BANNER, "Test about me",
        Set.of("Test Skill"), Set.of("Test Interest"), Set.of(Language.ENGLISH, Language.SPANISH));

    // Act
    StudentProfileDTO profile = studentService.updateProfile(STUDENT_NUMBER, changes);

    // Assert
    assertEquals(PNG_BANNER, profile.banner());
    assertEquals(PNG_BANNER, profile.pfp());
    assertEquals("Test about me", profile.aboutMe());
    assertEquals(Set.of("Test Skill"), profile.skills());
    assertEquals(Set.of("Test Interest"), profile.interests());
    assertEquals(Set.of(Language.ENGLISH, Language.SPANISH), profile.languages());
    assertNotNull(profile.privateProfile());
    verify(studentRepository).save(student);
  }

  @Test
  @DisplayName("Editing with no languages throws AT_LEAST_ONE_LANGUAGE_REQUIRED")
  void editingWithoutLanguagesIsRejected() {
    // Arrange
    UpdateProfileRequestDTO changes = new UpdateProfileRequestDTO(null, null, null, Set.of(), Set.of(), Set.of());

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> studentService.updateProfile(STUDENT_NUMBER, changes));

    // Assert
    assertEquals(ErrorCode.AT_LEAST_ONE_LANGUAGE_REQUIRED, e.getCode());
    verify(studentRepository, never()).save(any());
  }

  @Test
  @DisplayName("Editing with an invalid banner throws INVALID_BANNER")
  void editingWithAnInvalidBannerIsRejected() {
    // Arrange
    UpdateProfileRequestDTO changes = new UpdateProfileRequestDTO("data:image/gif;base64,R0lGODlh", null, null,
        Set.of(), Set.of(), Set.of(Language.ENGLISH));

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> studentService.updateProfile(STUDENT_NUMBER, changes));

    // Assert
    assertEquals(ErrorCode.INVALID_BANNER, e.getCode());
    verify(studentRepository, never()).save(any());
  }

  @Test
  @DisplayName("Editing with an invalid profile photo throws INVALID_PROFILE_PHOTO")
  void editingWithAnInvalidProfilePhotoIsRejected() {
    // Arrange
    UpdateProfileRequestDTO changes = new UpdateProfileRequestDTO(null, "data:image/gif;base64,R0lGODlh", null,
        Set.of(), Set.of(), Set.of(Language.ENGLISH));

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> studentService.updateProfile(STUDENT_NUMBER, changes));

    // Assert
    assertEquals(ErrorCode.INVALID_PROFILE_PHOTO, e.getCode());
    verify(studentRepository, never()).save(any());
  }

  // profile links (#547)

  @Test
  @DisplayName("Editing links saves them checked and answers with the whole profile")
  void editingLinksSavesThem() {
    // Arrange
    when(studentRepository.findLockedByNumber(STUDENT_NUMBER)).thenReturn(Optional.of(student));

    // Act
    StudentProfileDTO profile = studentService.updateLinks(STUDENT_NUMBER,
        Map.of(ProfileLink.GITHUB, " @test-user ", ProfileLink.WEBSITE, "https://example.com"));

    // Assert
    assertEquals(Map.of(ProfileLink.GITHUB, "test-user", ProfileLink.WEBSITE, "https://example.com"), profile.links());
    assertNotNull(profile.privateProfile());
    verify(studentRepository).save(student);
  }

  @Test
  @DisplayName("Editing with an invalid link throws its code and saves nothing")
  void editingWithAnInvalidLinkIsRejected() {
    // Arrange
    student.setLinks(Map.of(ProfileLink.REDDIT, "test_user"));
    when(studentRepository.findLockedByNumber(STUDENT_NUMBER)).thenReturn(Optional.of(student));

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> studentService.updateLinks(STUDENT_NUMBER, Map.of(ProfileLink.REDDIT, "test user")));

    // Assert
    assertEquals(ErrorCode.INVALID_PROFILE_USERNAME, e.getCode());
    assertEquals(Map.of(ProfileLink.REDDIT, "test_user"), student.getLinks());
    verify(studentRepository, never()).save(any());
  }

  @Test
  @DisplayName("Another student sees the links, without the private part")
  void anotherStudentSeesTheLinks() {
    // Arrange
    student.setLinks(Map.of(ProfileLink.SPOTIFY, "https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy"));
    Student otherStudent = withNumber(ModelTestData.student("Other Test Student"), OTHER_STUDENT_NUMBER);

    // Act
    StudentProfileDTO profile = studentService.getProfile(STUDENT_NUMBER, otherStudent);

    // Assert
    assertEquals(Map.of(ProfileLink.SPOTIFY, "https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy"), profile.links());
    assertNull(profile.privateProfile());
  }

  // edit student statute

  @Test
  @DisplayName("Adding a statute saves its type and end date and the record shows them")
  void addingStatuteSavesIt() {
    // Arrange
    LocalDate endDate = LocalDate.now().plusMonths(6);

    // Act
    StudentRecordDTO record = studentService.setStatute(STUDENT_NUMBER,
        new StatuteRequestDTO(StatuteType.WORKING_STUDENT, endDate), staff());

    // Assert
    assertEquals(StatuteType.WORKING_STUDENT, record.statuteType());
    assertEquals(endDate, record.statuteEndDate());
    verify(studentRepository).save(student);
  }

  @Test
  @DisplayName("Adding a statute replaces the current one, even of the same type (GR7)")
  void addingStatuteReplacesTheCurrentOne() {
    // Arrange
    student.assignStatute(StatuteType.WORKING_STUDENT, LocalDate.now().plusMonths(1));
    LocalDate newEndDate = LocalDate.now().plusYears(1);

    // Act
    studentService.setStatute(STUDENT_NUMBER, new StatuteRequestDTO(StatuteType.WORKING_STUDENT, newEndDate),
        staff());

    // Assert
    assertEquals(newEndDate, student.getStatuteEndDate());
  }

  @Test
  @DisplayName("A statute ending today is accepted, it's still active until the end of the day")
  void statuteEndingTodayIsAccepted() {
    // Act
    studentService.setStatute(STUDENT_NUMBER, new StatuteRequestDTO(StatuteType.STUDENT_PARENT, LocalDate.now()),
        staff());

    // Assert
    assertTrue(student.hasActiveStatute());
  }

  @Test
  @DisplayName("A statute that ended yesterday throws STATUTE_END_DATE_IN_PAST and the old one stays")
  void statuteEndingYesterdayIsRejected() {
    // Arrange
    LocalDate currentEndDate = LocalDate.now().plusMonths(1);
    student.assignStatute(StatuteType.WORKING_STUDENT, currentEndDate);
    StatuteRequestDTO statute = new StatuteRequestDTO(StatuteType.STUDENT_PARENT, LocalDate.now().minusDays(1));

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> studentService.setStatute(STUDENT_NUMBER, statute, staff()));

    // Assert
    assertEquals(ErrorCode.STATUTE_END_DATE_IN_PAST, e.getCode());
    assertEquals(StatuteType.WORKING_STUDENT, student.getStatuteType());
    assertEquals(currentEndDate, student.getStatuteEndDate());
    verify(studentRepository, never()).save(any());
  }

  @Test
  @DisplayName("Adding a statute to an unknown student throws NOT_FOUND")
  void addingStatuteToUnknownStudent() {
    // Arrange
    StatuteRequestDTO statute = new StatuteRequestDTO(StatuteType.WORKING_STUDENT, LocalDate.now());

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> studentService.setStatute(99999L, statute, staff()));

    // Assert
    assertEquals(ErrorCode.NOT_FOUND, e.getCode());
  }

  @Test
  @DisplayName("Ending a statute removes it")
  void endingStatuteRemovesIt() {
    // Arrange
    student.assignStatute(StatuteType.WORKING_STUDENT, LocalDate.now().plusMonths(1));

    // Act
    studentService.removeStatute(STUDENT_NUMBER);

    // Assert
    assertNull(student.getStatuteType());
    assertNull(student.getStatuteEndDate());
    assertFalse(student.hasActiveStatute());
    verify(studentRepository).save(student);
  }

  @Test
  @DisplayName("Ending the statute of a student who has none throws STUDENT_HAS_NO_STATUTE, nothing is saved")
  void endingMissingStatuteIsRefused() {
    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> studentService.removeStatute(STUDENT_NUMBER));

    // Assert
    assertEquals(ErrorCode.STUDENT_HAS_NO_STATUTE, e.getCode());
    verify(studentRepository, never()).save(any());
  }

  // start academic year

  @Test
  @DisplayName("Starting a new year wipes every profile, so each student has to take the test again (GR1)")
  void newYearWipesProfiles() {
    // Arrange
    Student other = withNumber(ModelTestData.student("Other Test Student"), OTHER_STUDENT_NUMBER);
    other.setPersonalityProfile(new PersonalityProfile(0.5, 0.5, 0.5, 0.5, 0.5));
    List<Student> withProfile = List.of(student, other);
    when(studentRepository.findByPersonalityProfileIsNotNull()).thenReturn(withProfile);

    // Act
    studentService.clearPersonalityProfiles(new AcademicYearStartedEvent(new AcademicYear(2027)));

    // Assert
    assertNull(student.getPersonalityProfile());
    assertNull(other.getPersonalityProfile());
    assertTrue(student.requiresPersonalityTest());
    assertTrue(other.requiresPersonalityTest());
    verify(studentRepository).saveAll(withProfile);
  }

  private static Staff staff() {
    return withNumber(new Staff("staff@example.com", "staff@test.com", "Test Staff", "hash"), STAFF_NUMBER);
  }

  // personality test

  @Test
  @DisplayName("Taking the test saves the scored profile on the student")
  void takePersonalityTestSavesProfile() {
    // Arrange - the shared student already has a profile, this one is still new
    student.setPersonalityProfile(null);
    when(studentRepository.save(student)).thenReturn(student);

    // Act
    PersonalityProfileDTO result = studentService.takePersonalityTest(STUDENT_NUMBER, NEUTRAL_ANSWERS);

    // Assert
    verify(studentRepository).save(student);
    assertEquals(new PersonalityProfileDTO(0.5, 0.5, 0.5, 0.5, 0.5), result);
    assertEquals(PersonalityProfileDTO.from(student.getPersonalityProfile()), result);
  }

  @Test
  @DisplayName("Taking the test for an unknown student throws NOT_FOUND")
  void takePersonalityTestUnknownStudent() {
    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> studentService.takePersonalityTest(99999L, NEUTRAL_ANSWERS));

    // Assert
    assertEquals(ErrorCode.NOT_FOUND, e.getCode());
    verify(studentRepository, never()).save(any());
  }

  @Test
  @DisplayName("A student who already has a profile can't retake the test (GR1)")
  void takePersonalityTestTwiceIsRejected() {
    // Arrange - the shared student already took the test
    PersonalityProfile existing = student.getPersonalityProfile();

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> studentService.takePersonalityTest(STUDENT_NUMBER, NEUTRAL_ANSWERS));

    // Assert - the old profile is kept untouched
    assertEquals(ErrorCode.PERSONALITY_TEST_ALREADY_TAKEN, e.getCode());
    assertSame(existing, student.getPersonalityProfile());
    verify(studentRepository, never()).save(any());
  }

  private static <T extends User> T withNumber(T user, Long number) {
    ReflectionTestUtils.setField(user, "number", number);
    return user;
  }

}
