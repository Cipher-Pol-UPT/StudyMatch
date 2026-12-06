package com.studymatch.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.util.ReflectionTestUtils;

import com.studymatch.dtos.ApplyTutorRequestDTO;
import com.studymatch.dtos.PageDTO;
import com.studymatch.dtos.SubjectEditionResponseDTO;
import com.studymatch.dtos.SubjectTutorApplicationDTO;
import com.studymatch.dtos.TutorApplicationDTO;
import com.studymatch.dtos.TutorEligibleSubjectDTO;
import com.studymatch.dtos.TutorRankingDTO;
import com.studymatch.enums.NotificationTarget;
import com.studymatch.enums.NotificationType;
import com.studymatch.enums.TutorApplicationStatus;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Enrolment;
import com.studymatch.models.ModelTestData;
import com.studymatch.models.Student;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.models.TutorApplication;
import com.studymatch.models.TutorRole;
import com.studymatch.repositories.TutorApplicationRepository;

class TutorApplicationServiceTest {

  private static final Long STUDENT_NUMBER = 1L;
  private static final Long SUBJECT_ID = 5L;
  private static final PageRequest FIRST_DECIDED_PAGE = PageRequest.of(0, 20,
      Sort.by(Sort.Order.desc("decidedAt"), Sort.Order.desc("id")));

  private TutorApplicationRepository tutorApplicationRepository;
  private EnrolmentService enrolmentService;
  private TutorRoleService tutorRoleService;
  private SubjectEditionService subjectEditionService;
  private SubjectService subjectService;
  private NotificationService notificationService;
  private TutorApplicationService tutorApplicationService;

  private Student student;

  @BeforeEach
  void setUp() {
    tutorApplicationRepository = mock(TutorApplicationRepository.class);
    enrolmentService = mock(EnrolmentService.class);
    tutorRoleService = mock(TutorRoleService.class);
    subjectEditionService = mock(SubjectEditionService.class);
    subjectService = mock(SubjectService.class);
    notificationService = mock(NotificationService.class);
    tutorApplicationService = new TutorApplicationService(tutorApplicationRepository, enrolmentService, tutorRoleService,
        subjectEditionService, subjectService, notificationService);
    student = ModelTestData.student("Test Student");
    ReflectionTestUtils.setField(student, "number", STUDENT_NUMBER);
  }

  // a subject the student passed (grade 15), with the edition and subject ids the rules compare against
  private Enrolment passedEnrolment() {
    Enrolment enrolment = ModelTestData.enrolment(student);
    enrolment.setFinalGrade(15);
    SubjectEdition edition = enrolment.getSubjectEdition();
    ReflectionTestUtils.setField(edition, "id", 99L);
    ReflectionTestUtils.setField(edition.getSubject(), "id", SUBJECT_ID);
    return enrolment;
  }

  @Test
  @DisplayName("Blocking a student cancels their pending applications and says how many")
  void cancelPendingApplications() {
    // Arrange
    TutorApplication first = new TutorApplication(student, ModelTestData.subject(), "test motivation");
    TutorApplication second = new TutorApplication(student, ModelTestData.subject(), "test motivation");
    when(tutorApplicationRepository.findByStudentNumberAndStatus(STUDENT_NUMBER, TutorApplicationStatus.PENDING))
        .thenReturn(List.of(first, second));

    // Act
    int cancelled = tutorApplicationService.cancelPending(STUDENT_NUMBER);

    // Assert
    assertEquals(2, cancelled);
    assertEquals(TutorApplicationStatus.CANCELLED, first.getStatus());
    assertEquals(TutorApplicationStatus.CANCELLED, second.getStatus());
    verify(tutorApplicationRepository).saveAll(List.of(first, second));
  }

  @Test
  @DisplayName("A student without pending applications has nothing cancelled")
  void noPendingApplications() {
    // Act - the repository finds nothing by default
    int cancelled = tutorApplicationService.cancelPending(STUDENT_NUMBER);

    // Assert
    assertEquals(0, cancelled);
  }

  @Test
  @DisplayName("Pending applications are counted without changing them")
  void countPendingApplications() {
    // Arrange
    TutorApplication application = new TutorApplication(student, ModelTestData.subject(), "test motivation");
    when(tutorApplicationRepository.findByStudentNumberAndStatus(STUDENT_NUMBER, TutorApplicationStatus.PENDING))
        .thenReturn(List.of(application));

    // Act
    int pending = tutorApplicationService.countPending(STUDENT_NUMBER);

    // Assert
    assertEquals(1, pending);
    assertEquals(TutorApplicationStatus.PENDING, application.getStatus());
  }

  @Test
  @DisplayName("The passed subjects are listed with their rank and eligibility")
  void listsApplicableSubjects() {
    // Arrange
    Enrolment maths = passedEnrolment();
    Subject subject = maths.getSubjectEdition().getSubject();
    AcademicYear year = maths.getSubjectEdition().getAcademicYear();
    when(enrolmentService.getPassedEnrolments(student)).thenReturn(List.of(maths));
    when(enrolmentService.getTutorRanking(maths)).thenReturn(new TutorRankingDTO(2, 40, true));
    when(tutorApplicationRepository.findByStudentNumberAndStatus(STUDENT_NUMBER, TutorApplicationStatus.PENDING))
        .thenReturn(List.of());
    when(tutorRoleService.getTutoredSubjects(STUDENT_NUMBER)).thenReturn(List.of());
    when(subjectEditionService.findCurrentYear()).thenReturn(Optional.of(year));
    when(subjectEditionService.hasEdition(subject, year)).thenReturn(true);

    // Act
    List<TutorEligibleSubjectDTO> result = tutorApplicationService.listApplicableSubjects(student);

    // Assert
    assertEquals(1, result.size());
    TutorEligibleSubjectDTO item = result.getFirst();
    assertEquals(SUBJECT_ID, item.subjectId());
    assertEquals("Test Subject", item.subjectName());
    assertEquals(15, item.finalGrade());
    assertEquals(2, item.position());
    assertEquals(40, item.editionSize());
    assertTrue(item.eligible());
    assertFalse(item.hasPendingApplication());
    assertFalse(item.hasTutorRole());
    assertTrue(item.hasCurrentEdition());
  }

  @Test
  @DisplayName("An eligible student applies and the application is Pending")
  void applies() {
    // Arrange
    Enrolment maths = passedEnrolment();
    Subject subject = maths.getSubjectEdition().getSubject();
    when(enrolmentService.getPassedEnrolment(student, SUBJECT_ID)).thenReturn(maths);
    when(enrolmentService.getTutorRanking(maths)).thenReturn(new TutorRankingDTO(1, 10, true));
    when(subjectEditionService.findCurrentEdition(subject)).thenReturn(Optional.of(maths.getSubjectEdition()));
    when(tutorApplicationRepository.save(any(TutorApplication.class)))
        .thenAnswer(invocation -> invocation.getArgument(0));

    // Act
    TutorApplicationDTO result = tutorApplicationService.apply(student,
        new ApplyTutorRequestDTO(SUBJECT_ID, "test motivation"));

    // Assert
    assertEquals(SUBJECT_ID, result.subjectId());
    assertEquals(TutorApplicationStatus.PENDING, result.status());
    verify(tutorApplicationRepository).save(any(TutorApplication.class));
  }

  @Test
  @DisplayName("Applying tells every teacher of the subject's current edition")
  void applyNotifiesTeachers() {
    // Arrange
    Enrolment maths = passedEnrolment();
    SubjectEdition edition = maths.getSubjectEdition();
    when(enrolmentService.getPassedEnrolment(student, SUBJECT_ID)).thenReturn(maths);
    when(enrolmentService.getTutorRanking(maths)).thenReturn(new TutorRankingDTO(1, 10, true));
    when(subjectEditionService.findCurrentEdition(edition.getSubject())).thenReturn(Optional.of(edition));
    when(tutorApplicationRepository.save(any(TutorApplication.class))).thenAnswer(invocation -> {
      TutorApplication application = invocation.getArgument(0);
      ReflectionTestUtils.setField(application, "id", 7L);
      return application;
    });

    // Act
    tutorApplicationService.apply(student, new ApplyTutorRequestDTO(SUBJECT_ID, "test motivation"));

    // Assert
    verify(notificationService).notifyAll(edition.getTeachers(), NotificationType.TUTOR_APPLICATION_SUBMITTED,
        NotificationTarget.TUTOR_APPLICATION, 7L, Map.of("subject", "Test Subject", "subjectId", SUBJECT_ID,
            "student", "Test Student", "number", STUDENT_NUMBER));
  }

  @Test
  @DisplayName("A student outside the top 5% can't apply")
  void notEligibleCannotApply() {
    // Arrange
    Enrolment maths = passedEnrolment();
    when(enrolmentService.getPassedEnrolment(student, SUBJECT_ID)).thenReturn(maths);
    when(enrolmentService.getTutorRanking(maths)).thenReturn(new TutorRankingDTO(6, 10, false));

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> tutorApplicationService.apply(student, new ApplyTutorRequestDTO(SUBJECT_ID, "test motivation")));

    // Assert
    assertEquals(ErrorCode.NOT_ELIGIBLE_FOR_TUTORING, e.getCode());
  }

  @Test
  @DisplayName("A student with a pending application can't apply again")
  void pendingApplicationCannotApply() {
    // Arrange
    Enrolment maths = passedEnrolment();
    when(enrolmentService.getPassedEnrolment(student, SUBJECT_ID)).thenReturn(maths);
    when(enrolmentService.getTutorRanking(maths)).thenReturn(new TutorRankingDTO(1, 10, true));
    when(tutorApplicationRepository.existsByStudentNumberAndSubjectIdAndStatus(STUDENT_NUMBER, SUBJECT_ID,
        TutorApplicationStatus.PENDING)).thenReturn(true);

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> tutorApplicationService.apply(student, new ApplyTutorRequestDTO(SUBJECT_ID, "test motivation")));

    // Assert
    assertEquals(ErrorCode.TUTOR_APPLICATION_ALREADY_PENDING, e.getCode());
  }

  @Test
  @DisplayName("A rejected application doesn't block a new one")
  void rejectedApplicationDoesNotBlock() {
    // Arrange - the student was rejected before, so no pending application exists
    Enrolment maths = passedEnrolment();
    Subject subject = maths.getSubjectEdition().getSubject();
    when(enrolmentService.getPassedEnrolment(student, SUBJECT_ID)).thenReturn(maths);
    when(enrolmentService.getTutorRanking(maths)).thenReturn(new TutorRankingDTO(1, 10, true));
    when(tutorApplicationRepository.existsByStudentNumberAndSubjectIdAndStatus(STUDENT_NUMBER, SUBJECT_ID,
        TutorApplicationStatus.PENDING)).thenReturn(false);
    when(subjectEditionService.findCurrentEdition(subject)).thenReturn(Optional.of(maths.getSubjectEdition()));
    when(tutorApplicationRepository.save(any(TutorApplication.class)))
        .thenAnswer(invocation -> invocation.getArgument(0));

    // Act
    TutorApplicationDTO result = tutorApplicationService.apply(student,
        new ApplyTutorRequestDTO(SUBJECT_ID, "test motivation"));

    // Assert
    assertEquals(TutorApplicationStatus.PENDING, result.status());
    verify(tutorApplicationRepository).save(any(TutorApplication.class));
  }

  @Test
  @DisplayName("A student who already tutors the subject can't apply again")
  void tutorRoleCannotApply() {
    // Arrange
    Enrolment maths = passedEnrolment();
    when(enrolmentService.getPassedEnrolment(student, SUBJECT_ID)).thenReturn(maths);
    when(enrolmentService.getTutorRanking(maths)).thenReturn(new TutorRankingDTO(1, 10, true));
    when(tutorRoleService.hasTutorRole(STUDENT_NUMBER, SUBJECT_ID)).thenReturn(true);

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> tutorApplicationService.apply(student, new ApplyTutorRequestDTO(SUBJECT_ID, "test motivation")));

    // Assert
    assertEquals(ErrorCode.TUTOR_ROLE_ALREADY_EXISTS, e.getCode());
  }

  @Test
  @DisplayName("A subject without a current edition can't be applied to")
  void noCurrentEditionCannotApply() {
    // Arrange
    Enrolment maths = passedEnrolment();
    Subject subject = maths.getSubjectEdition().getSubject();
    when(enrolmentService.getPassedEnrolment(student, SUBJECT_ID)).thenReturn(maths);
    when(enrolmentService.getTutorRanking(maths)).thenReturn(new TutorRankingDTO(1, 10, true));
    when(subjectEditionService.findCurrentEdition(subject)).thenReturn(Optional.empty());

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> tutorApplicationService.apply(student, new ApplyTutorRequestDTO(SUBJECT_ID, "test motivation")));

    // Assert
    assertEquals(ErrorCode.SUBJECT_NOT_TAUGHT_THIS_YEAR, e.getCode());
    verifyNoInteractions(notificationService);
  }

  // approve tutor application (#81)

  private Teacher teacher() {
    Teacher teacher = ModelTestData.teacher();
    ReflectionTestUtils.setField(teacher, "number", 99L);
    return teacher;
  }

  // a subject the teacher teaches this year, with its current edition set up for checkCanDecide
  private Subject taughtSubject() {
    Subject subject = ModelTestData.subject();
    ReflectionTestUtils.setField(subject, "id", SUBJECT_ID);
    SubjectEdition edition = ModelTestData.subjectEdition();
    ReflectionTestUtils.setField(edition, "id", 77L);
    when(subjectEditionService.getCurrentEdition(subject)).thenReturn(edition);
    return subject;
  }

  // the applicant still passed, in or out of the top 5% when the teacher decides
  private void rankedOnApproval(boolean eligible) {
    Enrolment maths = passedEnrolment();
    when(enrolmentService.getPassedEnrolment(student, SUBJECT_ID)).thenReturn(maths);
    when(enrolmentService.getTutorRanking(maths)).thenReturn(new TutorRankingDTO(eligible ? 1 : 3, 40, eligible));
  }

  // a list's batch lookups: the applicant passed with 15, 2nd of 40, and tutors nothing yet
  private void rankedInList() {
    Enrolment maths = passedEnrolment();
    ReflectionTestUtils.setField(maths, "id", 3L);
    when(enrolmentService.findPassedEnrolments(Set.of(student), Set.of(SUBJECT_ID))).thenReturn(List.of(maths));
    when(enrolmentService.getTutorRankings(any())).thenReturn(Map.of(3L, new TutorRankingDTO(2, 40, true)));
    when(tutorRoleService.getTutorBadges(Set.of(student))).thenReturn(Map.of());
  }

  @Test
  @DisplayName("The teacher lists the pending applications with grade, rank and previous ratings")
  void listsPendingApplications() {
    // Arrange
    Subject subject = taughtSubject();
    when(subjectService.getSubject(SUBJECT_ID)).thenReturn(subject);
    TutorApplication application = new TutorApplication(student, subject, "test motivation");
    ReflectionTestUtils.setField(application, "id", 7L);
    when(tutorApplicationRepository.findBySubjectIdAndStatusOrderBySubmittedAtAsc(SUBJECT_ID,
        TutorApplicationStatus.PENDING)).thenReturn(List.of(application));
    rankedInList();

    // Act
    List<SubjectTutorApplicationDTO> result = tutorApplicationService.listApplications(99L, SUBJECT_ID);

    // Assert
    assertEquals(1, result.size());
    SubjectTutorApplicationDTO item = result.getFirst();
    assertEquals(7L, item.applicationId());
    assertEquals(STUDENT_NUMBER, item.studentNumber());
    assertEquals(15, item.finalGrade());
    assertEquals(2, item.position());
    assertEquals(40, item.editionSize());
    assertEquals("test motivation", item.motivation());
    assertTrue(item.previousRatings().isEmpty());
    assertEquals(TutorApplicationStatus.PENDING, item.status());
    assertNull(item.decidedAt());
    assertNull(item.decidedBy());
  }

  @Test
  @DisplayName("Without a subject, the decided ones of every subject taught this year come a page at a time (#659)")
  void listsDecidedOfEverySubject() {
    // Arrange
    Subject subject = taughtSubject();
    SubjectEdition edition = ModelTestData.subjectEdition();
    ReflectionTestUtils.setField(edition.getSubject(), "id", SUBJECT_ID);
    when(subjectEditionService.listCurrentTaughtBy(99L)).thenReturn(List.of(SubjectEditionResponseDTO.from(edition)));
    TutorApplication application = new TutorApplication(student, subject, "test motivation");
    ReflectionTestUtils.setField(application, "id", 7L);
    application.reject(teacher(), "not this year");
    when(tutorApplicationRepository.findBySubjectIdInAndStatusIn(List.of(SUBJECT_ID),
        List.of(TutorApplicationStatus.APPROVED, TutorApplicationStatus.REJECTED), FIRST_DECIDED_PAGE))
        .thenReturn(new PageImpl<>(List.of(application), FIRST_DECIDED_PAGE, 21));
    rankedInList();

    // Act
    PageDTO<SubjectTutorApplicationDTO> result = tutorApplicationService.listDecided(99L, null, null, 0);

    // Assert
    assertEquals(21, result.totalElements());
    assertEquals(2, result.totalPages());
    SubjectTutorApplicationDTO item = result.content().getFirst();
    assertEquals(TutorApplicationStatus.REJECTED, item.status());
    assertEquals(2, item.position());
    assertEquals(40, item.editionSize());
    assertEquals("Test Teacher", item.decidedBy());
    assertEquals("not this year", item.rejectionReason());
    verify(subjectEditionService, never()).checkTaughtBy(any(), any());
  }

  @Test
  @DisplayName("One subject and one status asks only for those, after checking the teacher teaches it (#659)")
  void listsDecidedOfOneSubject() {
    // Arrange
    Subject subject = taughtSubject();
    when(subjectService.getSubject(SUBJECT_ID)).thenReturn(subject);
    when(tutorApplicationRepository.findBySubjectIdInAndStatusIn(List.of(SUBJECT_ID),
        List.of(TutorApplicationStatus.APPROVED), FIRST_DECIDED_PAGE))
        .thenReturn(new PageImpl<>(List.of(), FIRST_DECIDED_PAGE, 0));

    // Act
    PageDTO<SubjectTutorApplicationDTO> result = tutorApplicationService.listDecided(99L, SUBJECT_ID,
        TutorApplicationStatus.APPROVED, 0);

    // Assert
    assertTrue(result.content().isEmpty());
    verify(subjectEditionService).checkTaughtBy(77L, 99L);
    verify(subjectEditionService, never()).listCurrentTaughtBy(any());
  }

  @Test
  @DisplayName("A teacher with no subject this year gets an empty page without a query (#659)")
  void noSubjectsNoDecided() {
    // Arrange
    when(subjectEditionService.listCurrentTaughtBy(99L)).thenReturn(List.of());

    // Act
    PageDTO<SubjectTutorApplicationDTO> result = tutorApplicationService.listDecided(99L, null, null, 0);

    // Assert
    assertTrue(result.content().isEmpty());
    assertEquals(0, result.totalElements());
    verify(tutorApplicationRepository, never()).findBySubjectIdInAndStatusIn(any(), any(), any());
  }

  @Test
  @DisplayName("Pending and cancelled aren't decided, so asking for them is VALIDATION_FAILED (#659)")
  void pendingIsNotDecided() {
    for (TutorApplicationStatus status : List.of(TutorApplicationStatus.PENDING, TutorApplicationStatus.CANCELLED)) {
      // Act
      StudyMatchException e = assertThrows(StudyMatchException.class,
          () -> tutorApplicationService.listDecided(99L, SUBJECT_ID, status, 0));

      // Assert
      assertEquals(ErrorCode.VALIDATION_FAILED, e.getCode());
    }
    verifyNoInteractions(tutorApplicationRepository);
  }

  @Test
  @DisplayName("Approving creates the tutor role and sets the application to APPROVED")
  void approves() {
    // Arrange
    Subject subject = taughtSubject();
    TutorApplication application = new TutorApplication(student, subject, "test motivation");
    ReflectionTestUtils.setField(application, "id", 7L);
    when(tutorApplicationRepository.findLockedById(7L)).thenReturn(Optional.of(application));
    when(tutorApplicationRepository.save(application)).thenReturn(application);
    when(tutorRoleService.save(any(TutorRole.class))).thenAnswer(invocation -> invocation.getArgument(0));
    rankedOnApproval(true);

    // Act
    TutorApplicationDTO result = tutorApplicationService.approve(teacher(), 7L);

    // Assert
    assertEquals(TutorApplicationStatus.APPROVED, result.status());
    verify(tutorRoleService).save(any(TutorRole.class));
    verify(notificationService).notify(student, NotificationType.TUTOR_APPLICATION_APPROVED,
        NotificationTarget.TUTOR_APPLICATION, 7L, Map.of("subject", "Test Subject", "subjectId", SUBJECT_ID));
  }

  @Test
  @DisplayName("An applicant who still passed but fell out of the top 5% can't be approved (#659)")
  void outOfTopNotApproved() {
    // Arrange
    Subject subject = taughtSubject();
    TutorApplication application = new TutorApplication(student, subject, "test motivation");
    when(tutorApplicationRepository.findLockedById(7L)).thenReturn(Optional.of(application));
    rankedOnApproval(false);

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> tutorApplicationService.approve(teacher(), 7L));

    // Assert
    assertEquals(ErrorCode.NOT_ELIGIBLE_FOR_TUTORING, e.getCode());
    assertEquals(TutorApplicationStatus.PENDING, application.getStatus());
    verify(tutorRoleService, never()).save(any());
    verifyNoInteractions(notificationService);
  }

  @Test
  @DisplayName("Rejecting stores the reason and sets the application to REJECTED")
  void rejects() {
    // Arrange
    Subject subject = taughtSubject();
    TutorApplication application = new TutorApplication(student, subject, "test motivation");
    when(tutorApplicationRepository.findLockedById(7L)).thenReturn(Optional.of(application));
    when(tutorApplicationRepository.save(application)).thenReturn(application);

    // Act
    TutorApplicationDTO result = tutorApplicationService.reject(teacher(), 7L, "not good enough");

    // Assert
    assertEquals(TutorApplicationStatus.REJECTED, result.status());
    assertEquals("not good enough", application.getRejectionReason());
  }

  @Test
  @DisplayName("Rejecting tells the student, with the reason when there is one")
  void rejectNotifiesStudent() {
    // Arrange
    Subject subject = taughtSubject();
    TutorApplication application = new TutorApplication(student, subject, "test motivation");
    ReflectionTestUtils.setField(application, "id", 7L);
    when(tutorApplicationRepository.findLockedById(7L)).thenReturn(Optional.of(application));
    when(tutorApplicationRepository.save(application)).thenReturn(application);

    // Act
    tutorApplicationService.reject(teacher(), 7L, "not good enough");

    // Assert
    verify(notificationService).notify(student, NotificationType.TUTOR_APPLICATION_REJECTED,
        NotificationTarget.TUTOR_APPLICATION, 7L,
        Map.of("subject", "Test Subject", "subjectId", SUBJECT_ID, "reason", "not good enough"));
  }

  @Test
  @DisplayName("A teacher who doesn't teach the subject's current edition can't decide")
  void notTeacherCannotDecide() {
    // Arrange
    Subject subject = taughtSubject();
    TutorApplication application = new TutorApplication(student, subject, "test motivation");
    when(tutorApplicationRepository.findLockedById(7L)).thenReturn(Optional.of(application));
    doThrow(new StudyMatchException(ErrorCode.ACCESS_DENIED))
        .when(subjectEditionService).checkTaughtBy(77L, 99L);

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> tutorApplicationService.approve(teacher(), 7L));

    // Assert
    assertEquals(ErrorCode.ACCESS_DENIED, e.getCode());
    verify(tutorRoleService, never()).save(any());
    verifyNoInteractions(notificationService);
  }

  @Test
  @DisplayName("An application that doesn't exist gives NOT_FOUND")
  void missingApplication() {
    // Act - findById is empty by default
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> tutorApplicationService.approve(teacher(), 7L));

    // Assert
    assertEquals(ErrorCode.NOT_FOUND, e.getCode());
  }

  @Test
  @DisplayName("A decided application can't be decided again, even once the applicant is out of the top 5% (#659)")
  void alreadyDecidedCannotBeDecidedAgain() {
    // Arrange
    Subject subject = taughtSubject();
    TutorApplication application = new TutorApplication(student, subject, "test motivation");
    application.approve(ModelTestData.teacher());
    when(tutorApplicationRepository.findLockedById(7L)).thenReturn(Optional.of(application));
    rankedOnApproval(false);

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> tutorApplicationService.approve(teacher(), 7L));

    // Assert
    assertEquals(ErrorCode.APPLICATION_ALREADY_DECIDED, e.getCode());
    verify(enrolmentService, never()).getTutorRanking(any());
  }

}
