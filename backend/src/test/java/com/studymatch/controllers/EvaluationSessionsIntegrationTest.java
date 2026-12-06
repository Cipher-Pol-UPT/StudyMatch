package com.studymatch.controllers;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.enums.AssignmentType;
import com.studymatch.enums.NotificationTarget;
import com.studymatch.enums.NotificationType;
import com.studymatch.enums.RoomType;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Assignment;
import com.studymatch.models.Category;
import com.studymatch.models.Degree;
import com.studymatch.models.Enrolment;
import com.studymatch.models.EvaluationSession;
import com.studymatch.models.Group;
import com.studymatch.models.GroupingRule;
import com.studymatch.models.Lesson;
import com.studymatch.models.Notification;
import com.studymatch.models.Room;
import com.studymatch.models.Student;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.models.UnavailableSlot;
import com.studymatch.repositories.AcademicYearRepository;
import com.studymatch.repositories.AssignmentRepository;
import com.studymatch.repositories.CategoryRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.EnrolmentRepository;
import com.studymatch.repositories.EvaluationSessionRepository;
import com.studymatch.repositories.GroupRepository;
import com.studymatch.repositories.LessonRepository;
import com.studymatch.repositories.NotificationRepository;
import com.studymatch.repositories.RoomRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;
import com.studymatch.repositories.UnavailableSlotRepository;

import jakarta.persistence.EntityManager;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class EvaluationSessionsIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String TEACHER = "it.evalsessions.teacher@studymatch.com";
  // a Monday, sessions only go on weekdays (#657)
  private static final LocalDate DAY = LocalDate.of(2090, 1, 16);

  @Autowired private MockMvc mockMvc;
  @Autowired private PasswordEncoder passwordEncoder;
  @Autowired private EntityManager entityManager;
  @Autowired private TeacherRepository teacherRepository;
  @Autowired private DegreeRepository degreeRepository;
  @Autowired private CategoryRepository categoryRepository;
  @Autowired private SubjectRepository subjectRepository;
  @Autowired private AcademicYearRepository academicYearRepository;
  @Autowired private SubjectEditionRepository subjectEditionRepository;
  @Autowired private StudentRepository studentRepository;
  @Autowired private EnrolmentRepository enrolmentRepository;
  @Autowired private AssignmentRepository assignmentRepository;
  @Autowired private GroupRepository groupRepository;
  @Autowired private RoomRepository roomRepository;
  @Autowired private LessonRepository lessonRepository;
  @Autowired private EvaluationSessionRepository evaluationSessionRepository;
  @Autowired private NotificationRepository notificationRepository;
  @Autowired private UnavailableSlotRepository unavailableSlotRepository;

  private SubjectEdition edition;
  private SubjectEdition other;
  private Assignment exam;
  private Assignment project;
  private Assignment otherExam;
  private Student ana;
  private Student rui;
  private Student eva;
  private Student leo;
  private Room small;
  private Room big;
  private Room spare;
  private MockHttpSession teacher;
  private Teacher teacherAccount;
  private AcademicYear year;

  // ana, rui and eva in T1, leo in T2. ana is also in another subject's T1, which has its own exam
  @BeforeEach
  void setUp() throws Exception {
    Teacher saved = new Teacher("it.evalsessions.teacher@example.com", TEACHER, "Test Teacher",
        passwordEncoder.encode(PASSWORD));
    saved.setMustChangePassword(false);
    saved = teacherRepository.save(saved);
    teacherAccount = saved;

    Degree degree = degreeRepository.save(new Degree("IT Eval Sessions Degree", 3));
    Category category = categoryRepository.save(new Category("IT Eval Sessions Category"));
    year = academicYearRepository.save(new AcademicYear(2089));
    edition = edition(subjectRepository.save(new Subject("ITEVS1", "IT Compilers", 6, category)), year, saved);
    other = edition(subjectRepository.save(new Subject("ITEVS2", "IT Graphics", 6, category)), year, saved);

    exam = assignmentRepository.save(new Assignment(edition, "Exam", AssignmentType.EXAM, DAY,
        new BigDecimal("0.50"), null));
    project = assignmentRepository.save(new Assignment(edition, "Project", AssignmentType.PROJECT, DAY,
        new BigDecimal("0.50"), new GroupingRule(2, 3, 4, false)));
    otherExam = assignmentRepository.save(new Assignment(other, "Exam", AssignmentType.EXAM, DAY,
        BigDecimal.ONE, null));

    ana = student("ana");
    rui = student("rui");
    eva = student("eva");
    leo = student("leo");
    enrol(ana, edition, "T1");
    enrol(rui, edition, "T1");
    enrol(eva, edition, "T1");
    enrol(leo, edition, "T2");
    enrol(ana, other, "T1");

    small = roomRepository.save(new Room("IT.EVS.S", "IT EVS", 0, RoomType.CLASSROOM, 2, "IT.EVS.S"));
    big = roomRepository.save(new Room("IT.EVS.B", "IT EVS", 0, RoomType.CLASSROOM, 30, "IT.EVS.B"));
    spare = roomRepository.save(new Room("IT.EVS.X", "IT EVS", 0, RoomType.CLASSROOM, 30, "IT.EVS.X"));

    teacher = loginAs(TEACHER);
  }

  private SubjectEdition edition(Subject subject, AcademicYear year, Teacher teacher) {
    SubjectEdition saved = new SubjectEdition(subject, year, Set.of(teacher));
    saved.addClassSection("T1");
    saved.addClassSection("T2");
    return subjectEditionRepository.save(saved);
  }

  private Student student(String name) {
    return studentRepository.save(new Student("it.evalsessions." + name + "@example.com", "IT " + name, "hash",
        degreeRepository.findAll().getFirst(), 1));
  }

  private void enrol(Student student, SubjectEdition edition, String section) {
    enrolmentRepository.save(new Enrolment(student, edition.getClassSection(section)));
  }

  private MockHttpSession loginAs(String email) throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  private String sessions(SubjectEdition edition, Assignment assignment) {
    return "/subject-editions/" + edition.getId() + "/assignments/" + assignment.getId() + "/sessions";
  }

  private static String body(LocalDate date, String start, String end, List<Room> rooms, String who) {
    String roomIds = String.join(",", rooms.stream().map(room -> String.valueOf(room.getId())).toList());
    return "{\"date\":\"" + date + "\",\"start\":\"" + start + "\",\"end\":\"" + end + "\",\"roomIds\":[" + roomIds
        + "]" + (who.isEmpty() ? "" : "," + who) + "}";
  }

  // json path reads the numbers back as ints
  private static int n(Student student) {
    return student.getNumber().intValue();
  }

  private static String numbers(Student... students) {
    return "\"studentNumbers\":[" + String.join(",", List.of(students).stream()
        .map(student -> String.valueOf(student.getNumber())).toList()) + "]";
  }

  private ResultActions create(SubjectEdition edition, Assignment assignment, String body) throws Exception {
    return mockMvc.perform(post(sessions(edition, assignment)).with(csrf())
        .session(teacher)
        .contentType(MediaType.APPLICATION_JSON)
        .content(body));
  }

  private ResultActions create(String body) throws Exception {
    return create(edition, exam, body);
  }

  private List<Notification> notificationsOf(Student student, NotificationType type) {
    return notificationRepository.findByRecipientNumber(student.getNumber(), Pageable.unpaged()).getContent().stream()
        .filter(notification -> notification.getType() == type)
        .toList();
  }

  // the constructor refuses a past time, so a started session is moved back by hand
  private EvaluationSession startedSession() {
    EvaluationSession session = evaluationSessionRepository.save(new EvaluationSession(exam,
        DAY.atTime(9, 0), DAY.atTime(11, 0), big, List.of(ana)));
    entityManager.flush();
    entityManager.createNativeQuery("update evaluation_session set starts_at = :startsAt where id = :id")
        .setParameter("startsAt", LocalDateTime.now().minusMinutes(1))
        .setParameter("id", session.getId())
        .executeUpdate();
    entityManager.clear();
    return session;
  }

  @Test
  @DisplayName("a class split across rooms fills each one in student number order up to its capacity, a room nobody is left for gets nothing")
  void splitsAcrossRooms() throws Exception {
    // Arrange
    String request = body(DAY, "09:00", "11:00", List.of(small, big, spare), "\"classSections\":[\"T1\"]");

    // Act + Assert
    create(request)
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$", hasSize(2)))
        .andExpect(jsonPath("$[0].room").value("IT.EVS.S"))
        .andExpect(jsonPath("$[0].students[*].number").value(contains(n(ana), n(rui))))
        .andExpect(jsonPath("$[1].room").value("IT.EVS.B"))
        .andExpect(jsonPath("$[1].students[*].number").value(contains(n(eva))))
        .andExpect(jsonPath("$[1].students[0].classSection").value("T1"));
  }

  @Test
  @DisplayName("each student of a new session is told, with what, where and when, and it opens the subject")
  void notifiesScheduled() throws Exception {
    // Arrange
    String request = body(DAY, "09:00", "11:00", List.of(big), numbers(ana, leo));

    // Act
    create(request).andExpect(status().isCreated());

    // Assert
    List<Notification> told = notificationsOf(leo, NotificationType.EVALUATION_SESSION_SCHEDULED);
    assertEquals(1, told.size());
    assertEquals(NotificationTarget.SUBJECT_EDITION, told.getFirst().getTarget());
    assertEquals(edition.getId(), told.getFirst().getTargetId());
    assertEquals("Exam", told.getFirst().getParams().get("assignment"));
    assertEquals("IT Compilers", told.getFirst().getParams().get("subject"));
    assertEquals("IT.EVS.B", told.getFirst().getParams().get("room"));
    assertEquals("2090-01-16T09:00", told.getFirst().getParams().get("startsAt"));
    assertTrue(notificationsOf(rui, NotificationType.EVALUATION_SESSION_SCHEDULED).isEmpty());
  }

  @Test
  @DisplayName("a class, a group and numbers together count each student once")
  void picksByClassGroupAndNumber() throws Exception {
    // Arrange
    Group group = new Group(project, 1);
    group.addMember(leo);
    group.addMember(ana);
    group.publish();
    group = groupRepository.save(group);
    String request = body(DAY, "09:00", "11:00", List.of(big),
        "\"classSections\":[\"T1\"],\"groupIds\":[" + group.getId() + "]," + numbers(ana));

    // Act + Assert
    create(edition, project, request)
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$[0].students", hasSize(4)));
  }

  @Test
  @DisplayName("a draft group can't be picked, and an exam has no groups to pick")
  void groupsMustBePublishedGroupWork() throws Exception {
    // Arrange
    Group draft = groupRepository.save(new Group(project, 1));
    draft.addMember(leo);

    // Act + Assert
    create(edition, project, body(DAY, "09:00", "11:00", List.of(big), "\"groupIds\":[" + draft.getId() + "]"))
        .andExpect(status().isNotFound());
    create(body(DAY, "09:00", "11:00", List.of(big), "\"groupIds\":[" + draft.getId() + "]"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("ASSIGNMENT_NOT_GROUP_WORK"));
  }

  @Test
  @DisplayName("as many students as the rooms hold is fine, one more is ROOM_TOO_SMALL")
  void roomCapacityBoundary() throws Exception {
    // Act + Assert
    create(body(DAY, "09:00", "11:00", List.of(small), numbers(ana, rui, eva)))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ROOM_TOO_SMALL"))
        .andExpect(jsonPath("$.params.capacity").value(2))
        .andExpect(jsonPath("$.params.students").value(3));
    create(body(DAY, "09:00", "11:00", List.of(small), numbers(ana, rui)))
        .andExpect(status().isCreated());
  }

  @Test
  @DisplayName("a room with another session at that time is taken, one ending right when this starts isn't")
  void roomTakenBySession() throws Exception {
    // Arrange
    create(other, otherExam, body(DAY, "09:00", "11:00", List.of(big), numbers(ana)))
        .andExpect(status().isCreated());

    // Act + Assert
    create(body(DAY, "10:30", "12:00", List.of(big), numbers(rui)))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ROOM_TAKEN"))
        .andExpect(jsonPath("$.params.room").value("IT.EVS.B"));
    create(body(DAY, "11:00", "12:00", List.of(big), numbers(rui)))
        .andExpect(status().isCreated());
  }

  @Test
  @DisplayName("a room with a published lesson then is taken, a lesson made for attendance never is")
  void roomTakenByLesson() throws Exception {
    // Arrange
    lessonRepository.save(new Lesson(other.getClassSection("T2"), DAY.atTime(9, 0), DAY.atTime(11, 0), big, 0));
    lessonRepository.save(new Lesson(other.getClassSection("T2"), DAY.atTime(14, 0)));

    // Act + Assert
    create(body(DAY, "10:00", "12:00", List.of(big), numbers(rui)))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ROOM_TAKEN"));
    create(body(DAY, "14:00", "15:00", List.of(big), numbers(rui)))
        .andExpect(status().isCreated());
  }

  @Test
  @DisplayName("a student gets one session per assignment, and never two evaluations at once")
  void studentInTwoSessions() throws Exception {
    // Arrange
    create(body(DAY, "09:00", "11:00", List.of(big), numbers(ana))).andExpect(status().isCreated());

    // Act + Assert
    create(body(DAY.plusDays(1), "09:00", "11:00", List.of(big), numbers(rui, ana)))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("STUDENT_IN_TWO_SESSIONS"))
        .andExpect(jsonPath("$.params.number").value(ana.getNumber()));
    create(other, otherExam, body(DAY, "10:00", "12:00", List.of(spare), numbers(ana)))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("STUDENT_IN_TWO_SESSIONS"));
    create(other, otherExam, body(DAY, "11:00", "12:00", List.of(spare), numbers(ana)))
        .andExpect(status().isCreated());
  }

  @Test
  @DisplayName("ending when it starts, starting in the past, nobody picked and someone from outside are refused")
  void refusesBadRequests() throws Exception {
    // Arrange
    Student outsider = student("outsider");

    // Act + Assert
    create(body(DAY, "09:00", "09:00", List.of(big), numbers(ana)))
        .andExpect(jsonPath("$.code").value("SESSION_ENDS_BEFORE_START"));
    create(body(LocalDate.of(2020, 1, 15), "09:00", "11:00", List.of(big), numbers(ana)))
        .andExpect(jsonPath("$.code").value("SESSION_IN_PAST"));
    create(body(DAY, "09:00", "11:00", List.of(big), ""))
        .andExpect(jsonPath("$.code").value("SESSION_WITHOUT_STUDENTS"));
    create(body(DAY, "09:00", "11:00", List.of(big), numbers(outsider)))
        .andExpect(jsonPath("$.code").value("STUDENT_NOT_ENROLLED"))
        .andExpect(jsonPath("$.params.number").value(outsider.getNumber()));
    create(body(DAY, "09:00", "11:00", List.of(big), "\"classSections\":[\"T9\"]"))
        .andExpect(status().isNotFound());
  }

  @Test
  @DisplayName("an inactive room can't be booked")
  void inactiveRoom() throws Exception {
    // Arrange
    spare.setActive(false);

    // Act + Assert
    create(body(DAY, "09:00", "11:00", List.of(spare), numbers(ana)))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ROOM_INACTIVE"));
  }

  @Test
  @DisplayName("the check lists the students whose lessons it overlaps, saves nothing, and saving anyway works")
  void warnsAboutLessons() throws Exception {
    // Arrange
    lessonRepository.save(new Lesson(other.getClassSection("T1"), DAY.atTime(10, 0), DAY.atTime(12, 0), spare, 0));
    lessonRepository.save(new Lesson(other.getClassSection("T1"), DAY.atTime(11, 0), DAY.atTime(13, 0), spare, 0));
    String request = body(DAY, "09:00", "11:00", List.of(big), numbers(ana, rui));

    // Act + Assert
    mockMvc.perform(post(sessions(edition, exam) + "/check").with(csrf())
        .session(teacher)
        .contentType(MediaType.APPLICATION_JSON)
        .content(request))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$", hasSize(1)))
        .andExpect(jsonPath("$[0].number").value(ana.getNumber()))
        .andExpect(jsonPath("$[0].subject").value("IT Graphics"))
        .andExpect(jsonPath("$[0].classSection").value("T1"));
    assertTrue(evaluationSessionRepository.findByAssignmentOrderByStartsAtAscRoom_CodeAsc(exam).isEmpty());
    create(request).andExpect(status().isCreated());
  }

  @Test
  @DisplayName("the list has the sessions by time and who still has none")
  void listsSessions() throws Exception {
    // Arrange
    create(body(DAY, "14:00", "16:00", List.of(big), numbers(rui))).andExpect(status().isCreated());
    create(body(DAY, "09:00", "11:00", List.of(big), numbers(ana))).andExpect(status().isCreated());

    // Act + Assert
    mockMvc.perform(get(sessions(edition, exam)).session(teacher))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.sessions[*].students[0].number").value(contains(n(ana), n(rui))))
        .andExpect(jsonPath("$.sessions[0].started").value(false))
        .andExpect(jsonPath("$.withoutSession[*].number").value(contains(n(eva), n(leo))))
        .andExpect(jsonPath("$.withoutSession[1].classSection").value("T2"));
  }

  @Test
  @DisplayName("changing a session tells who stays about the new time, who leaves it's cancelled and who joins it's scheduled")
  void editsSession() throws Exception {
    // Arrange
    create(body(DAY, "09:00", "11:00", List.of(big), numbers(ana, rui))).andExpect(status().isCreated());
    Long id = evaluationSessionRepository.findByAssignmentOrderByStartsAtAscRoom_CodeAsc(exam).getFirst().getId();
    String edit = "{\"date\":\"" + DAY + "\",\"start\":\"10:00\",\"end\":\"12:00\",\"roomId\":" + spare.getId()
        + "," + numbers(ana, eva) + "}";

    // Act
    mockMvc.perform(put(sessions(edition, exam) + "/" + id).with(csrf())
        .session(teacher)
        .contentType(MediaType.APPLICATION_JSON)
        .content(edit))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.room").value("IT.EVS.X"))
        .andExpect(jsonPath("$.startsAt").value("2090-01-16T10:00:00"));

    // Assert
    assertEquals(1, notificationsOf(ana, NotificationType.EVALUATION_SESSION_CHANGED).size());
    assertEquals(1, notificationsOf(rui, NotificationType.EVALUATION_SESSION_CANCELLED).size());
    assertEquals(1, notificationsOf(eva, NotificationType.EVALUATION_SESSION_SCHEDULED).size());
  }

  @Test
  @DisplayName("changing only the students doesn't tell the ones who stay")
  void editsOnlyStudents() throws Exception {
    // Arrange
    create(body(DAY, "09:00", "11:00", List.of(big), numbers(ana))).andExpect(status().isCreated());
    Long id = evaluationSessionRepository.findByAssignmentOrderByStartsAtAscRoom_CodeAsc(exam).getFirst().getId();
    String edit = "{\"date\":\"" + DAY + "\",\"start\":\"09:00\",\"end\":\"11:00\",\"roomId\":" + big.getId()
        + "," + numbers(ana, rui) + "}";

    // Act
    mockMvc.perform(put(sessions(edition, exam) + "/" + id).with(csrf())
        .session(teacher)
        .contentType(MediaType.APPLICATION_JSON)
        .content(edit))
        .andExpect(status().isOk());

    // Assert
    assertTrue(notificationsOf(ana, NotificationType.EVALUATION_SESSION_CHANGED).isEmpty());
    assertEquals(1, notificationsOf(rui, NotificationType.EVALUATION_SESSION_SCHEDULED).size());
  }

  @Test
  @DisplayName("moving a student tells them, and a session left empty goes")
  void movesStudent() throws Exception {
    // Arrange
    create(body(DAY, "09:00", "11:00", List.of(small), numbers(ana))).andExpect(status().isCreated());
    create(body(DAY, "14:00", "16:00", List.of(big), numbers(rui))).andExpect(status().isCreated());
    Long target = evaluationSessionRepository.findByAssignmentOrderByStartsAtAscRoom_CodeAsc(exam).get(1).getId();

    // Act + Assert
    mockMvc.perform(put(sessions(edition, exam) + "/students/" + ana.getNumber()).with(csrf())
        .session(teacher)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"sessionId\":" + target + "}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.sessions", hasSize(1)))
        .andExpect(jsonPath("$.sessions[0].students[*].number").value(contains(n(ana), n(rui))));
    assertEquals(1, notificationsOf(ana, NotificationType.EVALUATION_SESSION_CHANGED).size());
  }

  @Test
  @DisplayName("moving a student who had no session gives them one, scheduled and not changed")
  void movesStudentWithoutSession() throws Exception {
    // Arrange
    create(body(DAY, "09:00", "11:00", List.of(big), numbers(ana))).andExpect(status().isCreated());
    Long target = evaluationSessionRepository.findByAssignmentOrderByStartsAtAscRoom_CodeAsc(exam).getFirst().getId();

    // Act
    mockMvc.perform(put(sessions(edition, exam) + "/students/" + eva.getNumber()).with(csrf())
        .session(teacher)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"sessionId\":" + target + "}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.sessions", hasSize(1)))
        .andExpect(jsonPath("$.sessions[0].students[*].number").value(contains(n(ana), n(eva))))
        .andExpect(jsonPath("$.withoutSession[*].number").value(contains(n(rui), n(leo))));

    // Assert
    assertEquals(1, notificationsOf(eva, NotificationType.EVALUATION_SESSION_SCHEDULED).size());
    assertTrue(notificationsOf(eva, NotificationType.EVALUATION_SESSION_CHANGED).isEmpty());
  }

  @Test
  @DisplayName("moving a student into a full room is ROOM_TOO_SMALL")
  void moveIntoFullRoom() throws Exception {
    // Arrange
    create(body(DAY, "09:00", "11:00", List.of(small), numbers(ana, rui))).andExpect(status().isCreated());
    Long full = evaluationSessionRepository.findByAssignmentOrderByStartsAtAscRoom_CodeAsc(exam).getFirst().getId();

    // Act + Assert
    mockMvc.perform(put(sessions(edition, exam) + "/students/" + eva.getNumber()).with(csrf())
        .session(teacher)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"sessionId\":" + full + "}"))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ROOM_TOO_SMALL"));
  }

  @Test
  @DisplayName("deleting a session tells its students and they have none again")
  void deletesSession() throws Exception {
    // Arrange
    create(body(DAY, "09:00", "11:00", List.of(big), numbers(ana))).andExpect(status().isCreated());
    Long id = evaluationSessionRepository.findByAssignmentOrderByStartsAtAscRoom_CodeAsc(exam).getFirst().getId();

    // Act
    mockMvc.perform(delete(sessions(edition, exam) + "/" + id).with(csrf()).session(teacher))
        .andExpect(status().isNoContent());

    // Assert
    assertEquals(1, notificationsOf(ana, NotificationType.EVALUATION_SESSION_CANCELLED).size());
    assertFalse(evaluationSessionRepository.existsById(id));
  }

  @Test
  @DisplayName("a session that started can't be changed, deleted or have someone moved out")
  void startedSessionIsFixed() throws Exception {
    // Arrange
    EvaluationSession started = startedSession();
    create(body(DAY, "14:00", "16:00", List.of(big), numbers(rui))).andExpect(status().isCreated());
    Long later = evaluationSessionRepository.findAll().stream()
        .filter(session -> !session.getId().equals(started.getId()))
        .findFirst().orElseThrow().getId();

    // Act + Assert
    mockMvc.perform(delete(sessions(edition, exam) + "/" + started.getId()).with(csrf()).session(teacher))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("SESSION_ALREADY_STARTED"));
    mockMvc.perform(put(sessions(edition, exam) + "/students/" + ana.getNumber()).with(csrf())
        .session(teacher)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"sessionId\":" + later + "}"))
        .andExpect(jsonPath("$.code").value("SESSION_ALREADY_STARTED"));
  }

  @Test
  @DisplayName("a session on a Saturday or a Sunday is outside the teaching week (#657)")
  void weekendIsOutsideHours() throws Exception {
    // Act + Assert
    create(body(DAY.plusDays(5), "09:00", "11:00", List.of(big), numbers(ana)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("SESSION_OUTSIDE_HOURS"));
    create(body(DAY.plusDays(6), "09:00", "11:00", List.of(big), numbers(ana)))
        .andExpect(jsonPath("$.code").value("SESSION_OUTSIDE_HOURS"));
    assertTrue(evaluationSessionRepository.findByAssignmentOrderByStartsAtAscRoom_CodeAsc(exam).isEmpty());
  }

  @Test
  @DisplayName("a session starts and ends on the hour or half hour, like the manual test's 14:23 to 15:20 (#657)")
  void oddMinutesAreOutsideHours() throws Exception {
    // Act + Assert
    create(body(DAY, "14:23", "15:20", List.of(big), numbers(ana)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("SESSION_OUTSIDE_HOURS"));
    create(body(DAY, "14:00", "15:20", List.of(big), numbers(ana)))
        .andExpect(jsonPath("$.code").value("SESSION_OUTSIDE_HOURS"));
    create(body(DAY, "14:30", "15:30", List.of(big), numbers(ana)))
        .andExpect(status().isCreated());
  }

  @Test
  @DisplayName("a session is between 8:00 and 20:00, both ends included (#657)")
  void beforeEightOrAfterEightPmIsOutsideHours() throws Exception {
    // Act + Assert
    create(body(DAY, "07:30", "09:00", List.of(big), numbers(ana)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("SESSION_OUTSIDE_HOURS"));
    create(body(DAY, "19:30", "20:30", List.of(big), numbers(ana)))
        .andExpect(jsonPath("$.code").value("SESSION_OUTSIDE_HOURS"));
    create(body(DAY, "08:00", "09:00", List.of(big), numbers(ana)))
        .andExpect(status().isCreated());
    create(body(DAY, "19:00", "20:00", List.of(big), numbers(rui)))
        .andExpect(status().isCreated());
  }

  @Test
  @DisplayName("a session on a slot the teacher can't teach is refused with that slot, the warning check too (#657)")
  void teacherUnavailableSlotIsRefused() throws Exception {
    // Arrange: DAY is a Monday, 10:00 to 10:30 marked as Can't teach
    unavailableSlotRepository.save(new UnavailableSlot(teacherAccount, year, DAY.getDayOfWeek(), LocalTime.of(10, 0)));

    // Act + Assert
    create(body(DAY, "09:00", "11:00", List.of(big), numbers(ana)))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("TEACHER_UNAVAILABLE"))
        .andExpect(jsonPath("$.params.day").value("MONDAY"))
        .andExpect(jsonPath("$.params.start").value("10:00"));
    mockMvc.perform(post(sessions(edition, exam) + "/check").with(csrf())
        .session(teacher)
        .contentType(MediaType.APPLICATION_JSON)
        .content(body(DAY, "10:00", "10:30", List.of(big), numbers(ana))))
        .andExpect(jsonPath("$.code").value("TEACHER_UNAVAILABLE"));
    // right before and right after the slot is fine
    create(body(DAY, "09:00", "10:00", List.of(big), numbers(ana))).andExpect(status().isCreated());
    create(body(DAY, "10:30", "11:30", List.of(spare), numbers(rui))).andExpect(status().isCreated());
  }

  @Test
  @DisplayName("editing a session onto a weekend or an unavailable slot is refused and the session stays (#657)")
  void editIntoBadTimeIsRefused() throws Exception {
    // Arrange
    create(body(DAY, "09:00", "10:00", List.of(big), numbers(ana))).andExpect(status().isCreated());
    Long id = evaluationSessionRepository.findByAssignmentOrderByStartsAtAscRoom_CodeAsc(exam).getFirst().getId();
    unavailableSlotRepository.save(new UnavailableSlot(teacherAccount, year, DAY.getDayOfWeek(), LocalTime.of(14, 0)));

    // Act + Assert
    edit(id, DAY.plusDays(5), "09:00", "10:00")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("SESSION_OUTSIDE_HOURS"));
    edit(id, DAY, "14:00", "15:00")
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("TEACHER_UNAVAILABLE"));
    assertEquals(DAY.atTime(9, 0), evaluationSessionRepository.findById(id).orElseThrow().getStartsAt());
  }

  private ResultActions edit(Long id, LocalDate date, String start, String end) throws Exception {
    return mockMvc.perform(put(sessions(edition, exam) + "/" + id).with(csrf())
        .session(teacher)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"date\":\"" + date + "\",\"start\":\"" + start + "\",\"end\":\"" + end + "\",\"roomId\":"
            + big.getId() + "," + numbers(ana) + "}"));
  }

}
