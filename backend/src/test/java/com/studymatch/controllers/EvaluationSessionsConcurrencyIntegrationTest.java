package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Pageable;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.studymatch.dtos.SessionRequestDTO;
import com.studymatch.enums.AssignmentType;
import com.studymatch.enums.RoomType;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Assignment;
import com.studymatch.models.Category;
import com.studymatch.models.Degree;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Room;
import com.studymatch.models.Student;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.repositories.AcademicYearRepository;
import com.studymatch.repositories.AssignmentRepository;
import com.studymatch.repositories.CategoryRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.EnrolmentRepository;
import com.studymatch.repositories.EvaluationSessionRepository;
import com.studymatch.repositories.NotificationRepository;
import com.studymatch.repositories.RoomRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;
import com.studymatch.services.EvaluationSessionService;

// two exams booking the same room at once. real commits, so it cleans up after itself
@SpringBootTest
@ActiveProfiles("test")
class EvaluationSessionsConcurrencyIntegrationTest {

  private static final LocalDate DAY = LocalDate.of(2086, 1, 15);

  // long enough for the other thread to reach the lock and be seen waiting
  private static final long WAITING_MILLIS = 700;

  @Autowired private EvaluationSessionService evaluationSessionService;
  @Autowired private EvaluationSessionRepository evaluationSessionRepository;
  @Autowired private NotificationRepository notificationRepository;
  @Autowired private TeacherRepository teacherRepository;
  @Autowired private DegreeRepository degreeRepository;
  @Autowired private CategoryRepository categoryRepository;
  @Autowired private SubjectRepository subjectRepository;
  @Autowired private AcademicYearRepository academicYearRepository;
  @Autowired private SubjectEditionRepository subjectEditionRepository;
  @Autowired private StudentRepository studentRepository;
  @Autowired private EnrolmentRepository enrolmentRepository;
  @Autowired private AssignmentRepository assignmentRepository;
  @Autowired private RoomRepository roomRepository;
  @Autowired private PlatformTransactionManager transactionManager;

  private final ExecutorService otherThread = Executors.newSingleThreadExecutor();
  private TransactionTemplate transaction;

  private Teacher teacher;
  private Degree degree;
  private Category category;
  private Subject subject;
  private AcademicYear year;
  private SubjectEdition edition;
  private Assignment theory;
  private Assignment practical;
  private Student ana;
  private Student rui;
  private Room room;

  @BeforeEach
  void setUp() {
    transaction = new TransactionTemplate(transactionManager);
    teacher = teacherRepository.save(new Teacher("it.concurrent.sessions@example.com",
        "it.concurrent.sessions@studymatch.com", "IT Concurrent Sessions", "hash"));
    degree = degreeRepository.save(new Degree("IT Concurrent Sessions Degree", 3));
    category = categoryRepository.save(new Category("IT Concurrent Sessions Category"));
    subject = subjectRepository.save(new Subject("ITCSES1", "IT Concurrent Sessions", 6, category));
    year = academicYearRepository.save(new AcademicYear(2085));
    SubjectEdition saved = new SubjectEdition(subject, year, Set.of(teacher));
    saved.addClassSection("T1");
    edition = subjectEditionRepository.save(saved);
    theory = assignmentRepository.save(new Assignment(edition, "Theory", AssignmentType.EXAM, DAY,
        new BigDecimal("0.50"), null));
    practical = assignmentRepository.save(new Assignment(edition, "Practical", AssignmentType.PRACTICAL_EXAM, DAY,
        new BigDecimal("0.50"), null));
    ana = studentRepository.save(new Student("it.concurrent.sessions.ana@example.com", "IT Ana", "hash", degree, 1));
    rui = studentRepository.save(new Student("it.concurrent.sessions.rui@example.com", "IT Rui", "hash", degree, 1));
    enrolmentRepository.save(new Enrolment(ana, edition.getClassSection("T1")));
    enrolmentRepository.save(new Enrolment(rui, edition.getClassSection("T1")));
    room = roomRepository.save(new Room("IT.CSES.1", "IT CSES", 0, RoomType.CLASSROOM, 30, "IT.CSES.1"));
  }

  @AfterEach
  void cleanUp() {
    otherThread.shutdownNow();
    transaction.executeWithoutResult(status -> {
      evaluationSessionRepository.deleteAll(evaluationSessionRepository
          .findByAssignmentOrderByStartsAtAscRoom_CodeAsc(theory));
      evaluationSessionRepository.deleteAll(evaluationSessionRepository
          .findByAssignmentOrderByStartsAtAscRoom_CodeAsc(practical));
      for (Student student : List.of(ana, rui)) {
        notificationRepository.deleteAll(notificationRepository
            .findByRecipientNumber(student.getNumber(), Pageable.unpaged()).getContent());
      }
    });
    enrolmentRepository.deleteAll(enrolmentRepository.findBySubjectEditionId(edition.getId()));
    assignmentRepository.deleteAll(List.of(theory, practical));
    subjectEditionRepository.delete(edition);
    studentRepository.deleteAll(List.of(ana, rui));
    roomRepository.delete(room);
    academicYearRepository.delete(year);
    subjectRepository.delete(subject);
    categoryRepository.delete(category);
    degreeRepository.delete(degree);
    teacherRepository.delete(teacher);
  }

  private void book(Assignment assignment, Student student) {
    evaluationSessionService.createSessions(edition.getId(), assignment.getId(),
        new SessionRequestDTO(DAY, LocalTime.of(9, 0), LocalTime.of(11, 0), List.of(room.getId()), null, null,
            List.of(student.getNumber())), teacher.getNumber());
  }

  @Test
  @DisplayName("Two bookings of one room at once: the second waits for the first, then finds the room taken")
  void secondBookingWaitsThenFindsRoomTaken() throws Exception {
    // Arrange
    Future<?>[] second = new Future<?>[1];

    // Act - the first is saved but not committed when the second starts
    transaction.executeWithoutResult(status -> {
      book(theory, ana);
      second[0] = otherThread.submit(() -> book(practical, rui));
      assertThrows(TimeoutException.class, () -> second[0].get(WAITING_MILLIS, TimeUnit.MILLISECONDS));
    });
    ExecutionException failed = assertThrows(ExecutionException.class, () -> second[0].get(5, TimeUnit.SECONDS));

    // Assert
    assertEquals(ErrorCode.ROOM_TAKEN, ((StudyMatchException) failed.getCause()).getCode());
    assertEquals(1, evaluationSessionRepository.findByAssignmentOrderByStartsAtAscRoom_CodeAsc(theory).size());
    assertEquals(0, evaluationSessionRepository.findByAssignmentOrderByStartsAtAscRoom_CodeAsc(practical).size());
  }

}
