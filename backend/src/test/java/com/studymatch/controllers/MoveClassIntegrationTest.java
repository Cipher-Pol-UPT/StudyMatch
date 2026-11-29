package com.studymatch.controllers;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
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

import com.jayway.jsonpath.JsonPath;
import com.studymatch.enums.NotificationType;
import com.studymatch.enums.RoomType;
import com.studymatch.models.Absence;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Category;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Degree;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Lesson;
import com.studymatch.models.Room;
import com.studymatch.models.Schedule;
import com.studymatch.models.ScheduleEntry;
import com.studymatch.models.Staff;
import com.studymatch.models.Student;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.models.User;
import com.studymatch.models.WeeklySession;
import com.studymatch.repositories.AbsenceRepository;
import com.studymatch.repositories.AcademicYearRepository;
import com.studymatch.repositories.CategoryRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.EnrolmentRepository;
import com.studymatch.repositories.LessonRepository;
import com.studymatch.repositories.NotificationRepository;
import com.studymatch.repositories.RoomRepository;
import com.studymatch.repositories.ScheduleRepository;
import com.studymatch.repositories.StaffRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;

// a year far in the future, so it's the current one and every lesson publishing makes is upcoming. Semester 1 runs
// from Monday 15 September 2098 to Friday 30 January 2099: 20 Mondays
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class MoveClassIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final int YEAR = 2098;
  private static final String SCHEDULE = "/academic-years/" + YEAR + "/semesters/1/schedule";
  private static final String REQUESTS = SCHEDULE + "/move-requests";
  private static final LocalDate FIRST = LocalDate.of(YEAR, 9, 15);
  private static final LocalDate LAST = LocalDate.of(YEAR + 1, 1, 30);

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private PasswordEncoder passwordEncoder;

  @Autowired
  private StaffRepository staffRepository;

  @Autowired
  private TeacherRepository teacherRepository;

  @Autowired
  private StudentRepository studentRepository;

  @Autowired
  private EnrolmentRepository enrolmentRepository;

  @Autowired
  private AcademicYearRepository academicYearRepository;

  @Autowired
  private CategoryRepository categoryRepository;

  @Autowired
  private DegreeRepository degreeRepository;

  @Autowired
  private SubjectRepository subjectRepository;

  @Autowired
  private SubjectEditionRepository subjectEditionRepository;

  @Autowired
  private RoomRepository roomRepository;

  @Autowired
  private ScheduleRepository scheduleRepository;

  @Autowired
  private LessonRepository lessonRepository;

  @Autowired
  private AbsenceRepository absenceRepository;

  @Autowired
  private NotificationRepository notificationRepository;

  private Teacher teacherA;
  private Student ana;
  private Student eva;
  private Enrolment anaEnrolment;
  private SubjectEdition edition;
  private Room c1;
  private Room c2;
  private AcademicYear year;
  private MockHttpSession staff;
  private MockHttpSession teacher;

  // one subject with a 2-hour classroom session: T1 (teacher A, Ana) and T2 (teacher B, Eva), both published on
  // Mondays at 9:00, T1 in C1 and T2 in C2. The lab is the wrong type for it
  @BeforeEach
  void setUp() throws Exception {
    academicYearRepository.save(new AcademicYear(YEAR - 1));
    year = new AcademicYear(YEAR);
    year.setSemesters(FIRST, LAST, LocalDate.of(YEAR + 1, 2, 15), LocalDate.of(YEAR + 1, 6, 30));
    year = academicYearRepository.save(year);
    Category category = categoryRepository.save(new Category("IT Move Class Category"));
    Degree degree = degreeRepository.save(new Degree("IT Move Class Degree", 3));

    teacherA = teacherRepository.save(teacher("a", "Move Teacher A"));
    Teacher teacherB = teacherRepository.save(teacher("b", "Move Teacher B"));

    Subject subject = new Subject("ITMV1", "IT Move Databases", 6, category);
    subject.addDegree(degree, 1, 1);
    subject.setWeeklySessions(List.of(new WeeklySession(120, RoomType.CLASSROOM)));
    subject = subjectRepository.save(subject);
    SubjectEdition newEdition = new SubjectEdition(subject, year, Set.of(teacherA, teacherB));
    newEdition.addClassSection("T1");
    newEdition.addClassSection("T2");
    newEdition.assignTeacher("T1", teacherA);
    newEdition.assignTeacher("T2", teacherB);
    edition = subjectEditionRepository.save(newEdition);

    ana = studentRepository.save(new Student("it.move.ana@example.com", "Ana Move", "hash", degree, 1));
    eva = studentRepository.save(new Student("it.move.eva@example.com", "Eva Move", "hash", degree, 1));
    anaEnrolment = enrolmentRepository.save(new Enrolment(ana, section("T1")));
    enrolmentRepository.save(new Enrolment(eva, section("T2")));

    c1 = roomRepository.save(new Room("IT-MV-C1", "ITMV", 0, RoomType.CLASSROOM, 40, 0, 0, 2, 2));
    c2 = roomRepository.save(new Room("IT-MV-C2", "ITMV", 0, RoomType.CLASSROOM, 40, 4, 0, 2, 2));
    roomRepository.save(new Room("IT-MV-L1", "ITMV", 0, RoomType.LAB, 30, 8, 0, 2, 2));

    Staff member = new Staff("it.move.staff@example.com", "it.move.staff@studymatch.com", "Move Staff",
        passwordEncoder.encode(PASSWORD));
    member.setMustChangePassword(false);
    staffRepository.save(member);
    staff = loginAs("it.move.staff@studymatch.com");
    teacher = loginAs("it.move.a@studymatch.com");

    publish(DayOfWeek.MONDAY, LocalTime.of(9, 0));
  }

  // T1 at that day and time in C1, T2 on Mondays at 9:00 in C2
  private void publish(DayOfWeek day, LocalTime start) throws Exception {
    scheduleRepository.save(new Schedule(year, 1, 0, 0, 10, LocalDateTime.of(YEAR, 9, 1, 12, 0), List.of(
        new ScheduleEntry(section("T1"), 0, c1, day, start, start.plusHours(2)),
        new ScheduleEntry(section("T2"), 0, c2, DayOfWeek.MONDAY, LocalTime.of(9, 0), LocalTime.of(11, 0)))));
    mockMvc.perform(post(SCHEDULE + "/publish").with(csrf()).session(staff)).andExpect(status().isNoContent());
    scheduleRepository.flush();
  }

  private Teacher teacher(String key, String name) {
    Teacher newTeacher = new Teacher("it.move." + key + "@example.com", "it.move." + key + "@studymatch.com", name,
        passwordEncoder.encode(PASSWORD));
    newTeacher.setMustChangePassword(false);
    return newTeacher;
  }

  private MockHttpSession loginAs(String email) throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  private ClassSection section(String code) {
    return edition.getClassSection(code);
  }

  private static String slots(String... slots) {
    List<String> json = new ArrayList<>();
    for (String slot : slots) {
      String[] parts = slot.split(" ");
      json.add("{\"day\":\"" + parts[0] + "\",\"start\":\"" + parts[1] + "\"}");
    }
    return "{\"slots\":[" + String.join(",", json) + "]}";
  }

  private ResultActions markUnavailable(String... slotList) throws Exception {
    return mockMvc.perform(put("/teachers/me/unavailability").with(csrf()).session(teacher)
        .contentType(MediaType.APPLICATION_JSON).content(slots(slotList)));
  }

  // the only open request's id
  private long openRequest() throws Exception {
    MvcResult result = mockMvc.perform(get(REQUESTS).session(staff))
        .andExpect(jsonPath("$", hasSize(1)))
        .andReturn();
    return ((Number) JsonPath.read(result.getResponse().getContentAsString(), "$[0].id")).longValue();
  }

  private ResultActions accept(long id, String day, String start, Long roomId) throws Exception {
    return mockMvc.perform(post(REQUESTS + "/" + id + "/accept").with(csrf()).session(staff)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"day\":\"" + day + "\",\"start\":\"" + start + "\",\"roomId\":" + roomId + "}"));
  }

  private List<Lesson> lessonsOf(String code) {
    return lessonRepository.findByClassSectionInAndStartsAtLessThanEqual(List.of(section(code)),
        LocalDateTime.of(YEAR + 2, 1, 1, 0, 0)).stream()
        .sorted((a, b) -> a.getStartsAt().compareTo(b.getStartsAt()))
        .toList();
  }

  private long notified(User user, NotificationType type) {
    return notificationRepository.findByRecipientNumber(user.getNumber(), Pageable.unpaged()).stream()
        .filter(n -> n.getType() == type)
        .count();
  }

  @Test
  @DisplayName("checking slots lists the published class they fall on, and saves nothing")
  void checkListsTheClass() throws Exception {
    mockMvc.perform(post("/teachers/me/unavailability/check").with(csrf()).session(teacher)
        .contentType(MediaType.APPLICATION_JSON).content(slots("MONDAY 10:00", "TUESDAY 10:00")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$", hasSize(1)))
        .andExpect(jsonPath("$[0].subjectCode").value("ITMV1"))
        .andExpect(jsonPath("$[0].classSection").value("T1"))
        .andExpect(jsonPath("$[0].semester").value(1))
        .andExpect(jsonPath("$[0].day").value("MONDAY"))
        .andExpect(jsonPath("$[0].start").value("09:00"))
        .andExpect(jsonPath("$[0].end").value("11:00"));
    mockMvc.perform(get("/teachers/me/unavailability").session(teacher)).andExpect(jsonPath("$", hasSize(0)));
    mockMvc.perform(get(REQUESTS).session(staff)).andExpect(jsonPath("$", hasSize(0)));
  }

  @Test
  @DisplayName("saving a slot in a published class opens one move request, and saving again doesn't open another")
  void savingOpensOneRequest() throws Exception {
    markUnavailable("MONDAY 10:00").andExpect(status().isOk());
    markUnavailable("MONDAY 10:00", "MONDAY 10:30").andExpect(status().isOk());
    markUnavailable("TUESDAY 10:00").andExpect(status().isOk());

    mockMvc.perform(get(REQUESTS).session(staff))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$", hasSize(1)))
        .andExpect(jsonPath("$[0].classSection").value("T1"))
        .andExpect(jsonPath("$[0].teacher").value("Move Teacher A"))
        .andExpect(jsonPath("$[0].day").value("MONDAY"))
        .andExpect(jsonPath("$[0].start").value("09:00"))
        .andExpect(jsonPath("$[0].status").value("OPEN"));
  }

  @Test
  @DisplayName("the options keep the teacher's slots, the other class's room and the room type, best first")
  void options() throws Exception {
    markUnavailable("MONDAY 10:00");
    long id = openRequest();

    // 9:00 is the class's own place, 9:30 runs into 10:00; C2 is T2's at 9:00 and the lab is the wrong type
    mockMvc.perform(get(REQUESTS + "/" + id + "/options").session(staff))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$", hasSize(3)))
        .andExpect(jsonPath("$[*].day").value(contains("MONDAY", "MONDAY", "MONDAY")))
        .andExpect(jsonPath("$[*].start").value(contains("08:00", "10:30", "11:00")))
        .andExpect(jsonPath("$[1].end").value("12:30"))
        .andExpect(jsonPath("$[*].room").value(contains("IT-MV-C1", "IT-MV-C1", "IT-MV-C1")));
  }

  @Test
  @DisplayName("accepting moves the published class and its upcoming lessons, but not one with attendance, and "
      + "tells the teacher and the class's students")
  void acceptMoves() throws Exception {
    Lesson withAbsence = lessonsOf("T1").get(3);
    absenceRepository.save(new Absence(withAbsence, anaEnrolment, false));
    markUnavailable("MONDAY 10:00");
    long id = openRequest();

    accept(id, "MONDAY", "10:30", c1.getId())
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("ACCEPTED"));
    lessonRepository.flush();

    mockMvc.perform(get(SCHEDULE).param("status", "PUBLISHED").session(staff))
        .andExpect(jsonPath("$.entries[?(@.classSection == 'T1')].start").value(contains("10:30")));
    List<Lesson> lessons = lessonsOf("T1");
    assertEquals(20, lessons.size());
    assertEquals(1, lessons.stream().filter(l -> l.getStartsAt().toLocalTime().equals(LocalTime.of(9, 0))).count());
    assertEquals(withAbsence.getId(), lessons.stream()
        .filter(l -> l.getStartsAt().toLocalTime().equals(LocalTime.of(9, 0))).findFirst().orElseThrow().getId());
    assertEquals(FIRST.atTime(10, 30), lessons.get(0).getStartsAt());
    assertEquals(FIRST.atTime(12, 30), lessons.get(0).getEndsAt());
    assertEquals(c1.getId(), lessons.get(0).getRoom().getId());
    assertEquals(20, lessonsOf("T2").size());

    assertEquals(1, notified(teacherA, NotificationType.CLASS_MOVED));
    assertEquals(1, notified(ana, NotificationType.CLASS_MOVED));
    assertEquals(0, notified(eva, NotificationType.CLASS_MOVED));
    mockMvc.perform(get(REQUESTS).session(staff)).andExpect(jsonPath("$", hasSize(0)));

    accept(id, "MONDAY", "08:00", c1.getId())
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("MOVE_REQUEST_CLOSED"));
  }

  @Test
  @DisplayName("after a reject, saving the same slot again opens nothing and the check doesn't ask about it")
  void sameSlotAfterRejectOpensNothing() throws Exception {
    markUnavailable("MONDAY 10:00");
    mockMvc.perform(post(REQUESTS + "/" + openRequest() + "/reject").with(csrf()).session(staff))
        .andExpect(status().isOk());

    mockMvc.perform(post("/teachers/me/unavailability/check").with(csrf()).session(teacher)
        .contentType(MediaType.APPLICATION_JSON).content(slots("MONDAY 10:00", "FRIDAY 10:00")))
        .andExpect(jsonPath("$", hasSize(0)));
    markUnavailable("MONDAY 10:00", "FRIDAY 10:00").andExpect(status().isOk());

    mockMvc.perform(get(REQUESTS).session(staff)).andExpect(jsonPath("$", hasSize(0)));
  }

  @Test
  @DisplayName("publishing again outdates a request the new timetable took off the slot, and moves one it didn't")
  void republishRechecksRequests() throws Exception {
    markUnavailable("MONDAY 10:00");
    long id = openRequest();

    publish(DayOfWeek.MONDAY, LocalTime.of(9, 30));
    mockMvc.perform(get(REQUESTS).session(staff))
        .andExpect(jsonPath("$", hasSize(1)))
        .andExpect(jsonPath("$[0].id").value(id))
        .andExpect(jsonPath("$[0].start").value("09:30"));

    publish(DayOfWeek.TUESDAY, LocalTime.of(9, 0));
    mockMvc.perform(get(REQUESTS).session(staff)).andExpect(jsonPath("$", hasSize(0)));
    accept(id, "MONDAY", "08:00", c1.getId()).andExpect(jsonPath("$.code").value("MOVE_REQUEST_CLOSED"));
  }

  @Test
  @DisplayName("any place that fits can be picked, not only the three listed")
  void acceptAnyPlaceThatFits() throws Exception {
    markUnavailable("MONDAY 10:00");
    long id = openRequest();

    accept(id, "WEDNESDAY", "14:00", c2.getId()).andExpect(status().isOk());
    lessonRepository.flush();
    assertEquals(FIRST.plusDays(2).atTime(14, 0), lessonsOf("T1").get(0).getStartsAt());
    assertEquals(c2.getId(), lessonsOf("T1").get(0).getRoom().getId());
  }

  @Test
  @DisplayName("a place that breaks a rule is MOVE_OPTION_INVALID, and nothing moves")
  void invalidOption() throws Exception {
    markUnavailable("MONDAY 10:00");
    long id = openRequest();

    accept(id, "MONDAY", "09:30", c1.getId())
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("MOVE_OPTION_INVALID"));
    accept(id, "MONDAY", "08:00", -1L).andExpect(jsonPath("$.code").value("MOVE_OPTION_INVALID"));
    assertEquals(FIRST.atTime(9, 0), lessonsOf("T1").get(0).getStartsAt());
    mockMvc.perform(get(REQUESTS).session(staff)).andExpect(jsonPath("$", hasSize(1)));
  }

  @Test
  @DisplayName("rejecting keeps the class and tells the teacher")
  void rejectKeeps() throws Exception {
    markUnavailable("MONDAY 10:00");
    long id = openRequest();

    mockMvc.perform(post(REQUESTS + "/" + id + "/reject").with(csrf()).session(staff))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("REJECTED"));

    assertEquals(1, notified(teacherA, NotificationType.CLASS_MOVE_REJECTED));
    assertEquals(0, notified(ana, NotificationType.CLASS_MOVE_REJECTED));
    assertEquals(FIRST.atTime(9, 0), lessonsOf("T1").get(0).getStartsAt());
    mockMvc.perform(get(REQUESTS).session(staff)).andExpect(jsonPath("$", hasSize(0)));
  }

  @Test
  @DisplayName("nothing fits when the teacher can't teach any time: no options, and the request stays open")
  void nothingFits() throws Exception {
    List<String> week = new ArrayList<>();
    for (String day : List.of("MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY")) {
      for (LocalTime time = LocalTime.of(8, 0); time.isBefore(LocalTime.of(20, 0)); time = time.plusMinutes(30)) {
        week.add(day + " " + time);
      }
    }
    markUnavailable(week.toArray(String[]::new)).andExpect(status().isOk());
    long id = openRequest();

    mockMvc.perform(get(REQUESTS + "/" + id + "/options").session(staff))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$", hasSize(0)));
    mockMvc.perform(get(REQUESTS).session(staff)).andExpect(jsonPath("$", hasSize(1)));
  }

  @Test
  @DisplayName("only Staff answers, and a request of another semester or that doesn't exist is NOT_FOUND")
  void accessAndNotFound() throws Exception {
    markUnavailable("MONDAY 10:00");
    long id = openRequest();

    mockMvc.perform(get(REQUESTS).session(teacher)).andExpect(status().isForbidden());
    mockMvc.perform(get(REQUESTS + "/-1/options").session(staff)).andExpect(status().isNotFound());
    mockMvc.perform(get("/academic-years/" + YEAR + "/semesters/2/schedule/move-requests/" + id + "/options")
        .session(staff)).andExpect(status().isNotFound());
  }

}
