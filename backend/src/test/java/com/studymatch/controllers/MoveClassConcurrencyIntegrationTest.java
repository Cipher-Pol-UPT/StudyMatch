package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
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

import com.studymatch.dtos.MoveDecisionDTO;
import com.studymatch.dtos.UnavailableSlotDTO;
import com.studymatch.enums.MoveRequestStatus;
import com.studymatch.enums.RoomType;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Category;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Degree;
import com.studymatch.models.Enrolment;
import com.studymatch.models.MoveRequest;
import com.studymatch.models.Room;
import com.studymatch.models.Schedule;
import com.studymatch.models.ScheduleEntry;
import com.studymatch.models.Student;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.models.User;
import com.studymatch.models.WeeklySession;
import com.studymatch.repositories.AcademicYearRepository;
import com.studymatch.repositories.CategoryRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.EnrolmentRepository;
import com.studymatch.repositories.LessonRepository;
import com.studymatch.repositories.MoveRequestRepository;
import com.studymatch.repositories.NotificationRepository;
import com.studymatch.repositories.RoomRepository;
import com.studymatch.repositories.ScheduleRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;
import com.studymatch.repositories.UnavailableSlotRepository;
import com.studymatch.services.MoveRequestService;
import com.studymatch.services.UnavailableSlotService;

// committed data, so two transactions really run at once. a year far ahead, so it's the current one
@SpringBootTest
@ActiveProfiles("test")
class MoveClassConcurrencyIntegrationTest {

  private static final int YEAR = 2096;

  // long enough for the other thread to reach the lock and be seen waiting
  private static final long WAITING_MILLIS = 700;

  @Autowired private MoveRequestService moveRequestService;
  @Autowired private UnavailableSlotService unavailableSlotService;
  @Autowired private MoveRequestRepository moveRequestRepository;
  @Autowired private UnavailableSlotRepository unavailableSlotRepository;
  @Autowired private NotificationRepository notificationRepository;
  @Autowired private LessonRepository lessonRepository;
  @Autowired private ScheduleRepository scheduleRepository;
  @Autowired private TeacherRepository teacherRepository;
  @Autowired private StudentRepository studentRepository;
  @Autowired private EnrolmentRepository enrolmentRepository;
  @Autowired private AcademicYearRepository academicYearRepository;
  @Autowired private CategoryRepository categoryRepository;
  @Autowired private DegreeRepository degreeRepository;
  @Autowired private SubjectRepository subjectRepository;
  @Autowired private SubjectEditionRepository subjectEditionRepository;
  @Autowired private RoomRepository roomRepository;
  @Autowired private PlatformTransactionManager transactionManager;

  private final ExecutorService otherThread = Executors.newSingleThreadExecutor();
  private TransactionTemplate transaction;

  private AcademicYear year;
  private Category category;
  private Degree degree;
  private Subject subject;
  private SubjectEdition edition;
  private Teacher teacherA;
  private Teacher teacherB;
  private Student ana;
  private Student eva;
  private Room c1;
  private Room c2;
  private Schedule schedule;

  // T1 (teacher A, Ana) on Mondays at 9:00 in C1, T2 (teacher B, Eva) at the same time in C2. Both teachers mark
  // Monday 10:00, so each class gets a request
  @BeforeEach
  void setUp() {
    transaction = new TransactionTemplate(transactionManager);
    AcademicYear newYear = new AcademicYear(YEAR);
    newYear.setSemesters(LocalDate.of(YEAR, 9, 14), LocalDate.of(YEAR + 1, 1, 29), LocalDate.of(YEAR + 1, 2, 15),
        LocalDate.of(YEAR + 1, 6, 30));
    year = academicYearRepository.save(newYear);
    category = categoryRepository.save(new Category("IT Concurrent Move Category"));
    degree = degreeRepository.save(new Degree("IT Concurrent Move Degree", 3));
    teacherA = teacherRepository.save(new Teacher("it.concurrent.move.a@example.com",
        "it.concurrent.move.a@studymatch.com", "IT Concurrent Move A", "hash"));
    teacherB = teacherRepository.save(new Teacher("it.concurrent.move.b@example.com",
        "it.concurrent.move.b@studymatch.com", "IT Concurrent Move B", "hash"));

    Subject newSubject = new Subject("ITCMV1", "IT Concurrent Move", 6, category);
    newSubject.addDegree(degree, 1, 1);
    newSubject.setWeeklySessions(List.of(new WeeklySession(120, RoomType.CLASSROOM)));
    subject = subjectRepository.save(newSubject);
    SubjectEdition newEdition = new SubjectEdition(subject, year, Set.of(teacherA, teacherB));
    newEdition.addClassSection("T1");
    newEdition.addClassSection("T2");
    newEdition.assignTeacher("T1", teacherA);
    newEdition.assignTeacher("T2", teacherB);
    edition = subjectEditionRepository.save(newEdition);

    ana = studentRepository.save(new Student("it.concurrent.move.ana@example.com", "IT Ana", "hash", degree, 1));
    eva = studentRepository.save(new Student("it.concurrent.move.eva@example.com", "IT Eva", "hash", degree, 1));
    enrolmentRepository.save(new Enrolment(ana, section("T1")));
    enrolmentRepository.save(new Enrolment(eva, section("T2")));
    c1 = roomRepository.save(new Room("IT-CMV-C1", "ITCMV", 0, RoomType.CLASSROOM, 40, "IT-CMV-C1"));
    c2 = roomRepository.save(new Room("IT-CMV-C2", "ITCMV", 0, RoomType.CLASSROOM, 40, "IT-CMV-C2"));

    Schedule published = new Schedule(year, 1, 0, 0, 10, LocalDateTime.of(YEAR, 9, 1, 12, 0), List.of(
        new ScheduleEntry(section("T1"), 0, c1, DayOfWeek.MONDAY, LocalTime.of(9, 0), LocalTime.of(11, 0)),
        new ScheduleEntry(section("T2"), 0, c2, DayOfWeek.MONDAY, LocalTime.of(9, 0), LocalTime.of(11, 0))));
    published.publish();
    schedule = scheduleRepository.save(published);

    List<UnavailableSlotDTO> monday = List.of(new UnavailableSlotDTO(DayOfWeek.MONDAY, LocalTime.of(10, 0)));
    unavailableSlotService.replaceCurrent(teacherA.getNumber(), monday);
    unavailableSlotService.replaceCurrent(teacherB.getNumber(), monday);
  }

  @AfterEach
  void cleanUp() {
    otherThread.shutdownNow();
    transaction.executeWithoutResult(status -> {
      moveRequestRepository.deleteAll(requests());
      unavailableSlotRepository.deleteAll(unavailableSlotRepository.findByAcademicYear(year));
      lessonRepository.deleteAll(lessonRepository.findByClassSectionInAndStartsAtLessThanEqual(
          List.of(section("T1"), section("T2")), LocalDateTime.of(YEAR + 2, 1, 1, 0, 0)));
      for (User user : List.<User>of(teacherA, teacherB, ana, eva)) {
        notificationRepository.deleteAll(notificationRepository
            .findByRecipientNumber(user.getNumber(), Pageable.unpaged()).getContent());
      }
    });
    scheduleRepository.delete(schedule);
    enrolmentRepository.deleteAll(enrolmentRepository.findBySubjectEditionId(edition.getId()));
    subjectEditionRepository.delete(edition);
    studentRepository.deleteAll(List.of(ana, eva));
    roomRepository.deleteAll(List.of(c1, c2));
    subjectRepository.delete(subject);
    teacherRepository.deleteAll(List.of(teacherA, teacherB));
    academicYearRepository.delete(year);
    categoryRepository.delete(category);
    degreeRepository.delete(degree);
  }

  private ClassSection section(String code) {
    return edition.getClassSection(code);
  }

  private List<MoveRequest> requests() {
    return moveRequestRepository.findAll().stream()
        .filter(request -> request.getAcademicYear().getStartYear() == YEAR)
        .toList();
  }

  private Long requestOf(String code) {
    return requests().stream()
        .filter(request -> request.getClassSection().getCode().equals(code))
        .findFirst().orElseThrow().getId();
  }

  @Test
  @DisplayName("Two accepts into the same room and time at once: the second waits for the first, then finds it taken")
  void secondAcceptWaitsThenFindsThePlaceTaken() throws Exception {
    // Arrange: Wednesday 14:00 in C1 fits either class while the other stays on Monday
    MoveDecisionDTO wednesday = new MoveDecisionDTO(DayOfWeek.WEDNESDAY, LocalTime.of(14, 0), c1.getId());
    Long first = requestOf("T1");
    Long second = requestOf("T2");
    Future<?>[] other = new Future<?>[1];

    // Act - the first is moved but not committed when the second starts
    transaction.executeWithoutResult(status -> {
      moveRequestService.accept(YEAR, 1, first, wednesday);
      other[0] = otherThread.submit(() -> moveRequestService.accept(YEAR, 1, second, wednesday));
      assertThrows(TimeoutException.class, () -> other[0].get(WAITING_MILLIS, TimeUnit.MILLISECONDS));
    });
    ExecutionException failed = assertThrows(ExecutionException.class, () -> other[0].get(5, TimeUnit.SECONDS));

    // Assert
    assertEquals(ErrorCode.MOVE_OPTION_INVALID, ((StudyMatchException) failed.getCause()).getCode());
    assertEquals(MoveRequestStatus.ACCEPTED, moveRequestRepository.findById(first).orElseThrow().getStatus());
    assertEquals(MoveRequestStatus.OPEN, moveRequestRepository.findById(second).orElseThrow().getStatus());
  }

}
