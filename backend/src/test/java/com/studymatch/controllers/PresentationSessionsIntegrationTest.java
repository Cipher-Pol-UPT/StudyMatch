package com.studymatch.controllers;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDate;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class PresentationSessionsIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String TEACHER = "it.presentations.teacher@studymatch.com";
  private static final LocalDate DAY = LocalDate.of(2091, 2, 12);

  @Autowired private MockMvc mockMvc;
  @Autowired private PasswordEncoder passwordEncoder;
  @Autowired private TeacherRepository teacherRepository;
  @Autowired private UnavailableSlotRepository unavailableSlotRepository;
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

  private SubjectEdition edition;
  private SubjectEdition other;
  private Assignment project;
  private Assignment exam;
  private Assignment otherExam;
  private Student ana;
  private Student rui;
  private Student eva;
  private Student leo;
  private Student zoe;
  private Group first;
  private Group second;
  private Group third;
  private Room hall;
  private Room tiny;
  private Room elsewhere;
  private MockHttpSession teacher;
  private Teacher teacherAccount;
  private AcademicYear year;

  // group 1 is ana and rui, 2 is eva and leo, 3 is zoe. ana and eva also take another subject with its own exam
  @BeforeEach
  void setUp() throws Exception {
    Teacher saved = new Teacher("it.presentations.teacher@example.com", TEACHER, "Test Teacher",
        passwordEncoder.encode(PASSWORD));
    saved.setMustChangePassword(false);
    saved = teacherRepository.save(saved);
    teacherAccount = saved;

    Degree degree = degreeRepository.save(new Degree("IT Presentations Degree", 3));
    Category category = categoryRepository.save(new Category("IT Presentations Category"));
    year = academicYearRepository.save(new AcademicYear(2090));
    edition = edition(subjectRepository.save(new Subject("ITPRS1", "IT Networks", 6, category)), year, saved);
    other = edition(subjectRepository.save(new Subject("ITPRS2", "IT Databases", 6, category)), year, saved);

    project = assignmentRepository.save(new Assignment(edition, "Project", AssignmentType.PROJECT, DAY,
        new BigDecimal("0.50"), new GroupingRule(2, 3, 4, false)));
    exam = assignmentRepository.save(new Assignment(edition, "Exam", AssignmentType.EXAM, DAY,
        new BigDecimal("0.50"), null));
    otherExam = assignmentRepository.save(new Assignment(other, "Exam", AssignmentType.EXAM, DAY,
        BigDecimal.ONE, null));

    ana = student("ana", degree);
    rui = student("rui", degree);
    eva = student("eva", degree);
    leo = student("leo", degree);
    zoe = student("zoe", degree);
    for (Student student : List.of(ana, rui, eva, leo, zoe)) {
      enrolmentRepository.save(new Enrolment(student, edition.getClassSection("T1")));
    }
    enrolmentRepository.save(new Enrolment(ana, other.getClassSection("T1")));
    enrolmentRepository.save(new Enrolment(eva, other.getClassSection("T1")));

    first = published(project, 1, ana, rui);
    second = published(project, 2, eva, leo);
    third = published(project, 3, zoe);

    hall = roomRepository.save(new Room("IT.PRS.H", "IT PRS", 0, RoomType.CLASSROOM, 30, "IT.PRS.H"));
    tiny = roomRepository.save(new Room("IT.PRS.T", "IT PRS", 0, RoomType.CLASSROOM, 1, "IT.PRS.T"));
    elsewhere = roomRepository.save(new Room("IT.PRS.E", "IT PRS", 0, RoomType.CLASSROOM, 30, "IT.PRS.E"));

    teacher = loginAs(TEACHER);
  }

  private SubjectEdition edition(Subject subject, AcademicYear year, Teacher teacher) {
    SubjectEdition saved = new SubjectEdition(subject, year, Set.of(teacher));
    saved.addClassSection("T1");
    return subjectEditionRepository.save(saved);
  }

  private Student student(String name, Degree degree) {
    return studentRepository.save(new Student("it.presentations." + name + "@example.com", "IT " + name, "hash",
        degree, 1));
  }

  private Group published(Assignment assignment, int number, Student... members) {
    Group group = new Group(assignment, number);
    List.of(members).forEach(group::addMember);
    group.publish();
    return groupRepository.save(group);
  }

  private MockHttpSession loginAs(String email) throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  private String presentations(Assignment assignment) {
    return "/subject-editions/" + edition.getId() + "/assignments/" + assignment.getId()
        + "/sessions/presentations";
  }

  private static String period(LocalDate date, String start, String end) {
    return "{\"date\":\"" + date + "\",\"start\":\"" + start + "\",\"end\":\"" + end + "\"}";
  }

  private static String planBody(Room room, int minutes, String... periods) {
    return "{\"periods\":[" + String.join(",", periods) + "],\"roomId\":" + room.getId() + ",\"minutes\":" + minutes
        + "}";
  }

  private static String slot(Group group, String start, String end) {
    return "{\"groupId\":" + group.getId() + ",\"date\":\"" + DAY + "\",\"start\":\"" + start + "\",\"end\":\"" + end
        + "\"}";
  }

  private static String saveBody(Room room, String... slots) {
    return "{\"roomId\":" + room.getId() + ",\"slots\":[" + String.join(",", slots) + "]}";
  }

  private ResultActions plan(Assignment assignment, String body) throws Exception {
    return mockMvc.perform(post(presentations(assignment) + "/plan").with(csrf())
        .session(teacher)
        .contentType(MediaType.APPLICATION_JSON)
        .content(body));
  }

  private ResultActions plan(String body) throws Exception {
    return plan(project, body);
  }

  private ResultActions save(String body) throws Exception {
    return mockMvc.perform(post(presentations(project)).with(csrf())
        .session(teacher)
        .contentType(MediaType.APPLICATION_JSON)
        .content(body));
  }

  // json path reads the ids and numbers back as ints
  private static int id(Group group) {
    return group.getId().intValue();
  }

  private static int n(Student student) {
    return student.getNumber().intValue();
  }

  private long notified(Student student) {
    return notificationRepository.findByRecipientNumber(student.getNumber(), Pageable.unpaged()).getContent().stream()
        .filter(notification -> notification.getType() == NotificationType.EVALUATION_SESSION_SCHEDULED)
        .count();
  }

  @Test
  @DisplayName("an hour in slots of 20 minutes gives each group one in group number order, nobody left over")
  void fillsInGroupOrder() throws Exception {
    // Act + Assert
    plan(planBody(hall, 20, period(DAY, "09:00", "10:00")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.slots[*].groupNumber").value(contains(1, 2, 3)))
        .andExpect(jsonPath("$.slots[*].startsAt").value(contains("2091-02-12T09:00:00", "2091-02-12T09:20:00",
            "2091-02-12T09:40:00")))
        .andExpect(jsonPath("$.slots[2].endsAt").value("2091-02-12T10:00:00"))
        .andExpect(jsonPath("$.slots[0].groupId").value(id(first)))
        .andExpect(jsonPath("$.slots[0].students[*].number").value(contains(n(ana), n(rui))))
        .andExpect(jsonPath("$.slots[0].students[0].classSection").value("T1"))
        .andExpect(jsonPath("$.leftOver", empty()))
        .andExpect(jsonPath("$.skipped").value(0));
    // the preview saves nothing
    assertTrue(evaluationSessionRepository.findByAssignmentOrderByStartsAtAscRoom_CodeAsc(project).isEmpty());
  }

  @Test
  @DisplayName("two slots for three groups leaves the last group over, a second period fits it")
  void groupsLeftOver() throws Exception {
    // Act + Assert
    plan(planBody(hall, 20, period(DAY, "09:00", "09:40")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.slots[*].groupNumber").value(contains(1, 2)))
        .andExpect(jsonPath("$.leftOver").value(contains(3)));
    plan(planBody(hall, 20, period(DAY, "09:00", "09:40"), period(DAY.plusDays(1), "14:00", "14:20")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.slots[*].groupNumber").value(contains(1, 2, 3)))
        .andExpect(jsonPath("$.slots[2].startsAt").value("2091-02-13T14:00:00"))
        .andExpect(jsonPath("$.leftOver", empty()));
  }

  @Test
  @DisplayName("a slot with a lesson or another session in the room is skipped, the next one takes the group")
  void roomClashSkipped() throws Exception {
    // Arrange
    lessonRepository.save(new Lesson(other.getClassSection("T1"), DAY.atTime(9, 0), DAY.atTime(9, 20), hall, 0));
    evaluationSessionRepository.save(new EvaluationSession(otherExam, DAY.atTime(9, 40), DAY.atTime(10, 0), hall,
        List.of(ana)));

    // Act + Assert
    plan(planBody(hall, 20, period(DAY, "09:00", "10:20")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.slots[*].startsAt").value(contains("2091-02-12T09:20:00", "2091-02-12T10:00:00")))
        .andExpect(jsonPath("$.slots[*].groupNumber").value(contains(1, 2)))
        .andExpect(jsonPath("$.leftOver").value(contains(3)))
        .andExpect(jsonPath("$.skipped").value(2));
  }

  @Test
  @DisplayName("a lesson ending as the period starts doesn't take its first slot")
  void touchingLessonNoClash() throws Exception {
    // Arrange
    lessonRepository.save(new Lesson(other.getClassSection("T1"), DAY.atTime(8, 0), DAY.atTime(9, 0), hall, 0));

    // Act + Assert
    plan(planBody(hall, 20, period(DAY, "09:00", "10:00")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.slots", hasSize(3)))
        .andExpect(jsonPath("$.skipped").value(0));
  }

  @Test
  @DisplayName("a group with someone in another evaluation then gives its slot to the next group and takes the one after")
  void busyGroupYields() throws Exception {
    // Arrange
    evaluationSessionRepository.save(new EvaluationSession(otherExam, DAY.atTime(9, 0), DAY.atTime(9, 20), elsewhere,
        List.of(ana)));

    // Act + Assert
    plan(planBody(hall, 20, period(DAY, "09:00", "10:00")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.slots[*].groupNumber").value(contains(2, 1, 3)))
        .andExpect(jsonPath("$.skipped").value(0));
  }

  @Test
  @DisplayName("a slot nobody waiting is free for is skipped")
  void nobodyFreeSkipped() throws Exception {
    // Arrange: ana is in group 1 and eva in group 2, the only ones left after zoe's slot
    evaluationSessionRepository.save(new EvaluationSession(otherExam, DAY.atTime(9, 0), DAY.atTime(9, 40), elsewhere,
        List.of(ana, eva)));

    // Act + Assert
    plan(planBody(hall, 20, period(DAY, "09:00", "10:20")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.slots[*].groupNumber").value(contains(3, 1, 2)))
        .andExpect(jsonPath("$.slots[1].startsAt").value("2091-02-12T09:40:00"))
        .andExpect(jsonPath("$.skipped").value(1));
  }

  @Test
  @DisplayName("a group with a session already is left out of the plan and isn't left over")
  void scheduledGroupLeftOut() throws Exception {
    // Arrange
    evaluationSessionRepository.save(new EvaluationSession(project, DAY.plusDays(2).atTime(9, 0),
        DAY.plusDays(2).atTime(9, 20), elsewhere, List.of(rui)));

    // Act + Assert
    plan(planBody(hall, 20, period(DAY, "09:00", "10:00")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.slots[*].groupNumber").value(contains(2, 3)))
        .andExpect(jsonPath("$.leftOver", empty()));
  }

  @Test
  @DisplayName("overlapping periods don't give one hour twice")
  void overlappingPeriods() throws Exception {
    // Act + Assert
    plan(planBody(hall, 20, period(DAY, "09:00", "09:40"), period(DAY, "09:20", "10:00")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.slots[*].startsAt").value(contains("2091-02-12T09:00:00", "2091-02-12T09:20:00",
            "2091-02-12T09:40:00")))
        .andExpect(jsonPath("$.skipped").value(1));
  }

  @Test
  @DisplayName("a period shorter than one slot leaves every group over")
  void periodTooShort() throws Exception {
    // Act + Assert
    plan(planBody(hall, 20, period(DAY, "09:00", "09:19")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.slots", empty()))
        .andExpect(jsonPath("$.leftOver").value(contains(1, 2, 3)));
  }

  @Test
  @DisplayName("an exam has no groups, a project without published groups can't be planned")
  void needsPublishedGroups() throws Exception {
    // Arrange
    Assignment mine = assignmentRepository.save(new Assignment(edition, "Draft project", AssignmentType.PROJECT,
        DAY, new BigDecimal("0.10"), new GroupingRule(2, 3, 4, false)));
    groupRepository.save(new Group(mine, 1));
    String request = planBody(hall, 20, period(DAY, "09:00", "10:00"));

    // Act + Assert
    plan(exam, request)
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("ASSIGNMENT_NOT_GROUP_WORK"));
    plan(mine, request)
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("NO_PUBLISHED_GROUPS"));
  }

  @Test
  @DisplayName("a room smaller than the biggest group is refused, one seat per member is enough")
  void roomTooSmall() throws Exception {
    // Act + Assert
    plan(planBody(tiny, 20, period(DAY, "09:00", "10:00")))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ROOM_TOO_SMALL"));
    // with groups 1 and 2 scheduled only zoe is left, and she fits
    evaluationSessionRepository.save(new EvaluationSession(project, DAY.plusDays(2).atTime(9, 0),
        DAY.plusDays(2).atTime(9, 20), elsewhere, List.of(ana, rui, eva, leo)));
    plan(planBody(tiny, 20, period(DAY, "09:00", "10:00")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.slots[*].groupNumber").value(contains(3)));
  }

  @Test
  @DisplayName("a period in the past, ending before it starts, an inactive room or zero minutes is refused")
  void badRequests() throws Exception {
    // Arrange
    Room closed = roomRepository.save(new Room("IT.PRS.C", "IT PRS", 0, RoomType.CLASSROOM, 30, "IT.PRS.C"));
    closed.setActive(false);

    // Act + Assert
    plan(planBody(hall, 20, period(LocalDate.now().minusDays(1), "09:00", "10:00")))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("SESSION_IN_PAST"));
    plan(planBody(hall, 20, period(DAY, "10:00", "10:00")))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("SESSION_ENDS_BEFORE_START"));
    plan(planBody(closed, 20, period(DAY, "09:00", "10:00")))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ROOM_INACTIVE"));
    plan(planBody(hall, 0, period(DAY, "09:00", "10:00")))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
    plan(planBody(hall, 1, period(DAY, "09:00", "09:01")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.slots", hasSize(1)));
  }

  @Test
  @DisplayName("saving with groups swapped books each group at its slot and tells its members")
  void savesSwapped() throws Exception {
    // Act
    save(saveBody(hall, slot(second, "09:00", "09:20"), slot(first, "09:20", "09:40")))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$", hasSize(2)))
        .andExpect(jsonPath("$[0].startsAt").value("2091-02-12T09:00:00"))
        .andExpect(jsonPath("$[0].room").value("IT.PRS.H"))
        .andExpect(jsonPath("$[0].students[*].number").value(contains(n(eva), n(leo))))
        .andExpect(jsonPath("$[1].students[*].number").value(contains(n(ana), n(rui))));

    // Assert
    assertEquals(2, evaluationSessionRepository.findByAssignmentOrderByStartsAtAscRoom_CodeAsc(project).size());
    assertEquals(1, notified(ana));
    assertEquals(1, notified(leo));
    assertEquals(0, notified(zoe));
  }

  // touching slots are in savesSwapped. that a failed save keeps nothing needs real commits, see the rollback test
  @Test
  @DisplayName("two slots of the save overlapping by one minute are a taken room")
  void saveOverlappingSlots() throws Exception {
    // Act + Assert
    save(saveBody(hall, slot(first, "09:00", "09:20"), slot(second, "09:19", "09:39")))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ROOM_TAKEN"));
  }

  @Test
  @DisplayName("a slot with a lesson in the room can't be saved")
  void saveLessonClash() throws Exception {
    // Arrange
    lessonRepository.save(new Lesson(other.getClassSection("T1"), DAY.atTime(9, 20), DAY.atTime(10, 0), hall, 0));

    // Act + Assert
    save(saveBody(hall, slot(first, "09:20", "09:40")))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ROOM_TAKEN"))
        .andExpect(jsonPath("$.params.room").value("IT.PRS.H"));
  }

  @Test
  @DisplayName("a member in another evaluation at the slot can't be booked")
  void saveBusyStudent() throws Exception {
    // Arrange
    evaluationSessionRepository.save(new EvaluationSession(otherExam, DAY.atTime(9, 0), DAY.atTime(9, 20), elsewhere,
        List.of(eva)));

    // Act + Assert
    save(saveBody(hall, slot(second, "09:00", "09:20")))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("STUDENT_IN_TWO_SESSIONS"))
        .andExpect(jsonPath("$.params.number").value(n(eva)));
  }

  @Test
  @DisplayName("a group sent twice, or one that isn't a published group of the assignment, is refused")
  void saveBadGroups() throws Exception {
    // Arrange
    Group draft = groupRepository.save(new Group(project, 4));

    // Act + Assert
    save(saveBody(hall, slot(first, "09:00", "09:20"), slot(first, "09:20", "09:40")))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("GROUP_IN_TWO_SLOTS"))
        .andExpect(jsonPath("$.params.group").value(1));
    save(saveBody(hall, slot(draft, "09:00", "09:20")))
        .andExpect(status().isNotFound());
  }

  @Test
  @DisplayName("Without logging in it's 401")
  void notLoggedIn() throws Exception {
    // Act + Assert
    mockMvc.perform(post(presentations(project) + "/plan").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content(planBody(hall, 20, period(DAY, "09:00", "10:00"))))
        .andExpect(status().isUnauthorized());
  }

  @Test
  @DisplayName("slots on the teacher's Can't teach slots are skipped like a busy room (#657)")
  void unavailableSlotsSkipped() throws Exception {
    // Arrange: DAY is a Monday, 9:00 to 9:30 marked, so the 9:00 and 9:20 slots touch it
    unavailableSlotRepository.save(new UnavailableSlot(teacherAccount, year, DAY.getDayOfWeek(), LocalTime.of(9, 0)));

    // Act + Assert
    plan(planBody(hall, 20, period(DAY, "09:00", "10:20")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.slots[*].startsAt").value(contains("2091-02-12T09:40:00", "2091-02-12T10:00:00")))
        .andExpect(jsonPath("$.slots[*].groupNumber").value(contains(1, 2)))
        .andExpect(jsonPath("$.leftOver").value(contains(3)))
        .andExpect(jsonPath("$.skipped").value(2));
  }

  @Test
  @DisplayName("saving a slot on the teacher's Can't teach slot is refused with that slot (#657)")
  void savingOnUnavailableSlotRefused() throws Exception {
    // Arrange
    unavailableSlotRepository.save(new UnavailableSlot(teacherAccount, year, DAY.getDayOfWeek(), LocalTime.of(9, 30)));

    // Act + Assert: that nothing stays saved is PresentationSessionsRollbackIntegrationTest's job, this test's
    // transaction would still see the first slot
    save(saveBody(hall, slot(first, "09:00", "09:20"), slot(second, "09:20", "09:40")))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("TEACHER_UNAVAILABLE"))
        .andExpect(jsonPath("$.params.start").value("09:30"));
  }

  @Test
  @DisplayName("a period on a weekend or past 20:00 is refused, a 20-minute slot inside the hours is fine (#657)")
  void periodsInsideTeachingHours() throws Exception {
    // Act + Assert
    plan(planBody(hall, 20, period(DAY.plusDays(5), "09:00", "10:00")))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("SESSION_OUTSIDE_HOURS"));
    plan(planBody(hall, 20, period(DAY, "19:40", "20:20")))
        .andExpect(jsonPath("$.code").value("SESSION_OUTSIDE_HOURS"));
    save(saveBody(hall, slot(first, "07:40", "08:00")))
        .andExpect(jsonPath("$.code").value("SESSION_OUTSIDE_HOURS"));
    save(saveBody(hall, slot(first, "19:40", "20:00")))
        .andExpect(status().isCreated());
  }

  @Test
  @DisplayName("a 9:20 presentation can change room and keep its time, a new time goes on the half hour (#657)")
  void editKeepsSlotTime() throws Exception {
    // Arrange
    save(saveBody(hall, slot(first, "09:20", "09:40"))).andExpect(status().isCreated());
    Long sessionId = evaluationSessionRepository.findByAssignmentOrderByStartsAtAscRoom_CodeAsc(project).getFirst()
        .getId();
    String url = "/subject-editions/" + edition.getId() + "/assignments/" + project.getId() + "/sessions/"
        + sessionId;

    // Act + Assert
    mockMvc.perform(put(url).with(csrf()).session(teacher).contentType(MediaType.APPLICATION_JSON)
            .content(editBody("09:20", "09:40")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.startsAt").value("2091-02-12T09:20:00"))
        .andExpect(jsonPath("$.room").value("IT.PRS.E"));
    mockMvc.perform(put(url).with(csrf()).session(teacher).contentType(MediaType.APPLICATION_JSON)
            .content(editBody("10:20", "10:40")))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("SESSION_OUTSIDE_HOURS"));
  }

  private String editBody(String start, String end) {
    return "{\"date\":\"" + DAY + "\",\"start\":\"" + start + "\",\"end\":\"" + end + "\",\"roomId\":"
        + elsewhere.getId() + ",\"studentNumbers\":[" + ana.getNumber() + "," + rui.getNumber() + "]}";
  }

}
