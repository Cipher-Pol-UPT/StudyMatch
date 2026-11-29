package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.DayOfWeek;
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
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.enums.NotificationType;
import com.studymatch.enums.RoomType;
import com.studymatch.enums.ScheduleStatus;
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

// the drafts are saved by hand, generating one is GenerateScheduleIntegrationTest's job. the year is far in the
// future, so every lesson publishing makes is upcoming
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class PublishScheduleIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final int YEAR = 2098;
  private static final String PATH = "/academic-years/" + YEAR + "/semesters/1/schedule";
  // semester 1 runs from Monday 15 September to Saturday 31 January, 20 Mondays and 20 Saturdays
  private static final LocalDate FIRST = LocalDate.of(YEAR, 9, 15);
  private static final LocalDate LAST = LocalDate.of(YEAR + 1, 1, 31);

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
  private NotificationRepository notificationRepository;

  private AcademicYear current;
  private Teacher teacherA;
  private Teacher teacherB;
  private Student ana;
  private Student eva;
  private SubjectEdition edition;
  private Room classroom;
  private Room lab;
  private MockHttpSession staff;

  // one subject with classes T1 (teacher A, Ana) and T2 (teacher B, Eva), a classroom and a lab. the year before
  // is older, so it isn't current
  @BeforeEach
  void setUp() throws Exception {
    academicYearRepository.save(new AcademicYear(YEAR - 1));
    current = new AcademicYear(YEAR);
    current.setSemesters(FIRST, LAST, LocalDate.of(YEAR + 1, 2, 15), LocalDate.of(YEAR + 1, 6, 30));
    current = academicYearRepository.save(current);
    Category category = categoryRepository.save(new Category("IT Publish Schedule Category"));
    Degree degree = degreeRepository.save(new Degree("IT Publish Schedule Degree", 3));

    teacherA = teacherRepository.save(new Teacher("it.pubschedule.a@example.com", "it.pubschedule.a@studymatch.com",
        "Publish Teacher A", "hash"));
    teacherB = teacherRepository.save(new Teacher("it.pubschedule.b@example.com", "it.pubschedule.b@studymatch.com",
        "Publish Teacher B", "hash"));

    Subject subject = new Subject("ITPS1", "IT Publish Schedule 1", 6, category);
    subject.addDegree(degree, 1, 1);
    subject = subjectRepository.save(subject);
    SubjectEdition newEdition = new SubjectEdition(subject, current, Set.of(teacherA, teacherB));
    newEdition.addClassSection("T1");
    newEdition.addClassSection("T2");
    newEdition.assignTeacher("T1", teacherA);
    newEdition.assignTeacher("T2", teacherB);
    edition = subjectEditionRepository.save(newEdition);

    ana = studentRepository.save(new Student("it.pubschedule.ana@example.com", "Ana Publish", "hash", degree, 1));
    eva = studentRepository.save(new Student("it.pubschedule.eva@example.com", "Eva Publish", "hash", degree, 1));
    enrolmentRepository.save(new Enrolment(ana, section("T1")));
    enrolmentRepository.save(new Enrolment(eva, section("T2")));

    classroom = roomRepository.save(new Room("IT-PS-C1", "ITPS", 0, RoomType.CLASSROOM, 40, 0, 0, 2, 2));
    lab = roomRepository.save(new Room("IT-PS-L1", "ITPS", 0, RoomType.LAB, 30, 4, 0, 2, 2));

    Staff member = new Staff("it.pubschedule.staff@example.com", "it.pubschedule.staff@studymatch.com",
        "Publish Staff", passwordEncoder.encode(PASSWORD));
    member.setMustChangePassword(false);
    staffRepository.save(member);
    staff = loginAs("it.pubschedule.staff@studymatch.com");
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

  // T1 on Mondays at 9:00 in the classroom, T2 on Saturdays at 10:00 in the lab: the semester's first and last day
  private Schedule draft(DayOfWeek t1Day) {
    return scheduleRepository.save(new Schedule(current, 1, 0, 0, 10, LocalDateTime.of(YEAR, 9, 1, 12, 0), List.of(
        new ScheduleEntry(section("T1"), 0, classroom, t1Day, LocalTime.of(9, 0), LocalTime.of(11, 0)),
        new ScheduleEntry(section("T2"), 0, lab, DayOfWeek.SATURDAY, LocalTime.of(10, 0), LocalTime.of(11, 30)))));
  }

  // flushed like a commit would, or the next draft's insert goes before the old one turning PUBLISHED
  private void publish() throws Exception {
    mockMvc.perform(post(PATH + "/publish").with(csrf()).session(staff))
        .andExpect(status().isNoContent());
    scheduleRepository.flush();
  }

  // every lesson of the class, oldest first
  private List<Lesson> lessonsOf(String code) {
    return lessonRepository.findByClassSectionInAndStartsAtLessThanEqual(List.of(section(code)),
        LocalDateTime.of(YEAR + 2, 1, 1, 0, 0)).stream()
        .sorted((a, b) -> a.getStartsAt().compareTo(b.getStartsAt()))
        .toList();
  }

  private long notified(User user) {
    return notificationRepository.findByRecipientNumber(user.getNumber(), Pageable.unpaged()).stream()
        .filter(n -> n.getType() == NotificationType.SCHEDULE_PUBLISHED)
        .count();
  }

  @Test
  @DisplayName("Publishing makes a lesson for every session of every week, from the first day to the last")
  void publishCreatesLessons() throws Exception {
    // Arrange
    Schedule schedule = draft(DayOfWeek.MONDAY);

    // Act
    publish();

    // Assert
    assertEquals(ScheduleStatus.PUBLISHED, scheduleRepository.findById(schedule.getId()).orElseThrow().getStatus());
    List<Lesson> monday = lessonsOf("T1");
    assertEquals(20, monday.size());
    assertEquals(FIRST.atTime(9, 0), monday.get(0).getStartsAt());
    assertEquals(FIRST.atTime(11, 0), monday.get(0).getEndsAt());
    assertEquals(classroom.getId(), monday.get(0).getRoom().getId());
    List<Lesson> saturday = lessonsOf("T2");
    assertEquals(20, saturday.size());
    assertEquals(LAST.atTime(10, 0), saturday.get(19).getStartsAt());
    assertEquals(lab.getId(), saturday.get(19).getRoom().getId());
  }

  @Test
  @DisplayName("Days off get no lessons")
  void daysOffSkipped() throws Exception {
    // Arrange: the first Monday off, and a run from the second to the third, with a Saturday in it
    draft(DayOfWeek.MONDAY);
    addDayOff("\"" + FIRST + "\"", "null");
    addDayOff("\"" + FIRST.plusWeeks(1) + "\"", "\"" + FIRST.plusWeeks(2) + "\"");

    // Act
    publish();

    // Assert
    List<Lesson> monday = lessonsOf("T1");
    assertEquals(17, monday.size());
    assertEquals(FIRST.plusWeeks(3).atTime(9, 0), monday.get(0).getStartsAt());
    assertEquals(19, lessonsOf("T2").size());
  }

  @Test
  @DisplayName("Publishing again replaces the published timetable and its upcoming lessons")
  void republishReplaces() throws Exception {
    // Arrange: T1 published on Mondays, then a draft with it on Wednesdays
    Schedule first = draft(DayOfWeek.MONDAY);
    publish();
    draft(DayOfWeek.WEDNESDAY);

    // Act
    publish();

    // Assert: the old timetable is gone, T1's lessons moved, T2's are the same
    assertTrue(scheduleRepository.findById(first.getId()).isEmpty());
    assertTrue(scheduleRepository.findByAcademicYearAndSemesterAndStatus(current, 1, ScheduleStatus.DRAFT).isEmpty());
    List<Lesson> t1 = lessonsOf("T1");
    assertEquals(20, t1.size());
    assertTrue(t1.stream().allMatch(l -> l.getStartsAt().getDayOfWeek() == DayOfWeek.WEDNESDAY));
    assertEquals(20, lessonsOf("T2").size());
  }

  @Test
  @DisplayName("The first publish tells every teacher and student, publishing again only those whose class changed")
  void notifiesAffected() throws Exception {
    // Arrange
    draft(DayOfWeek.MONDAY);
    publish();
    List<Long> afterFirst = List.of(notified(teacherA), notified(ana), notified(teacherB), notified(eva));
    draft(DayOfWeek.WEDNESDAY);

    // Act
    publish();

    // Assert: T1 moved, T2 didn't
    assertEquals(List.of(1L, 1L, 1L, 1L), afterFirst);
    assertEquals(2, notified(teacherA));
    assertEquals(2, notified(ana));
    assertEquals(1, notified(teacherB));
    assertEquals(1, notified(eva));
  }

  @Test
  @DisplayName("Publishing the same timetable again tells nobody")
  void unchangedNotifiesNobody() throws Exception {
    // Arrange
    draft(DayOfWeek.MONDAY);
    publish();
    draft(DayOfWeek.MONDAY);

    // Act
    publish();

    // Assert
    assertEquals(1, notified(teacherA));
    assertEquals(1, notified(eva));
    assertEquals(20, lessonsOf("T1").size());
  }

  @Test
  @DisplayName("A day marked off after publishing loses its lessons, the other days keep theirs")
  void dayOffAfterPublishing() throws Exception {
    // Arrange
    draft(DayOfWeek.MONDAY);
    publish();

    // Act: the first Saturday to the second Monday
    addDayOff("\"" + FIRST.plusDays(5) + "\"", "\"" + FIRST.plusWeeks(1) + "\"");

    // Assert
    assertEquals(19, lessonsOf("T1").size());
    assertEquals(FIRST.atTime(9, 0), lessonsOf("T1").get(0).getStartsAt());
    assertEquals(19, lessonsOf("T2").size());
  }

  @Test
  @DisplayName("Semester dates moved after publishing take the lessons outside them away")
  void newSemesterDates() throws Exception {
    // Arrange
    draft(DayOfWeek.MONDAY);
    publish();

    // Act: semester 1 a week shorter on both ends, now Monday 22 September to Saturday 24 January
    mockMvc.perform(put("/academic-years/" + YEAR + "/semesters").with(csrf()).session(staff)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"semester1Start\":\"" + FIRST.plusWeeks(1) + "\",\"semester1End\":\"" + LAST.minusWeeks(1)
            + "\",\"semester2Start\":\"" + (YEAR + 1) + "-02-15\",\"semester2End\":\"" + (YEAR + 1) + "-06-30\"}"))
        .andExpect(status().isOk());

    // Assert: a Monday and a Saturday gone at each end
    assertEquals(18, lessonsOf("T1").size());
    assertEquals(FIRST.plusWeeks(1).atTime(9, 0), lessonsOf("T1").get(0).getStartsAt());
    assertEquals(18, lessonsOf("T2").size());
    assertEquals(LAST.minusWeeks(1).atTime(10, 0), lessonsOf("T2").get(17).getStartsAt());
  }

  @Test
  @DisplayName("Publishing without a draft is NO_DRAFT_SCHEDULE")
  void noDraft() throws Exception {
    // Act + Assert
    mockMvc.perform(post(PATH + "/publish").with(csrf()).session(staff))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("NO_DRAFT_SCHEDULE"));
  }

  @Test
  @DisplayName("Publishing an older year's draft is ACADEMIC_YEAR_NOT_CURRENT")
  void olderYear() throws Exception {
    // Arrange
    AcademicYear older = academicYearRepository.findById(YEAR - 1).orElseThrow();
    scheduleRepository.save(new Schedule(older, 1, 0, 0, 10, LocalDateTime.of(YEAR - 1, 9, 1, 12, 0), List.of()));

    // Act + Assert
    mockMvc.perform(post("/academic-years/" + (YEAR - 1) + "/semesters/1/schedule/publish").with(csrf())
        .session(staff))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ACADEMIC_YEAR_NOT_CURRENT"));
  }

  @Test
  @DisplayName("Semesters 0 and 3 are NOT_FOUND")
  void semesterOutOfRange() throws Exception {
    // Act + Assert
    for (int semester : new int[] { 0, 3 }) {
      mockMvc.perform(post("/academic-years/" + YEAR + "/semesters/" + semester + "/schedule/publish")
          .with(csrf()).session(staff))
          .andExpect(status().isNotFound());
    }
  }

  @Test
  @DisplayName("A teacher can't publish")
  void notStaff() throws Exception {
    // Arrange
    Teacher teacher = new Teacher("it.pubschedule.c@example.com", "it.pubschedule.c@studymatch.com",
        "Publish Teacher C", passwordEncoder.encode(PASSWORD));
    teacher.setMustChangePassword(false);
    teacherRepository.save(teacher);
    draft(DayOfWeek.MONDAY);

    // Act + Assert
    mockMvc.perform(post(PATH + "/publish").with(csrf()).session(loginAs("it.pubschedule.c@studymatch.com")))
        .andExpect(status().isForbidden());
    assertEquals(0, lessonsOf("T1").size());
  }

  private void addDayOff(String firstDay, String lastDay) throws Exception {
    mockMvc.perform(post("/academic-years/" + YEAR + "/days-off").with(csrf()).session(staff)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"firstDay\":" + firstDay + ",\"lastDay\":" + lastDay + ",\"reason\":\"Holiday\"}"))
        .andExpect(status().isCreated());
  }

}
