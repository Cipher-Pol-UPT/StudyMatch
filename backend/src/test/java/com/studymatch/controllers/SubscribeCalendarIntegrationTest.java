package com.studymatch.controllers;

import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.nullValue;
import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import com.jayway.jsonpath.JsonPath;
import com.studymatch.enums.AssignmentType;
import com.studymatch.enums.RoomType;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Assignment;
import com.studymatch.models.Category;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Degree;
import com.studymatch.models.Enrolment;
import com.studymatch.models.EvaluationSession;
import com.studymatch.models.Lesson;
import com.studymatch.models.PersonalityProfile;
import com.studymatch.models.Room;
import com.studymatch.models.Staff;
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
import com.studymatch.repositories.LessonRepository;
import com.studymatch.repositories.RoomRepository;
import com.studymatch.repositories.StaffRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;
import com.studymatch.repositories.UserRepository;
import com.studymatch.utils.Tokens;

// the newest year is one with no dates far ahead, so the feed runs to its last day whatever today is.
// the feed starts 4 weeks back at midnight, so a lesson 28 days ago is in and one 29 days ago isn't
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class SubscribeCalendarIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final LocalDate TODAY = LocalDate.now();

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private PasswordEncoder passwordEncoder;

  @Autowired
  private UserRepository userRepository;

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
  private LessonRepository lessonRepository;

  @Autowired
  private AssignmentRepository assignmentRepository;

  @Autowired
  private EvaluationSessionRepository evaluationSessionRepository;

  private Student anaStudent;
  private Lesson ahead;
  private Lesson firstDay;
  private Lesson tooOld;
  private Assignment project;
  private MockHttpSession ana;
  private MockHttpSession teacher;
  private MockHttpSession staff;

  // one edition with T1 (the teacher, Ana): a lesson in 10 days, one on the feed's first day, one the day before
  // it, and an assignment in 12 days
  @BeforeEach
  void setUp() throws Exception {
    AcademicYear year = academicYearRepository.save(new AcademicYear(2199));
    Category category = categoryRepository.save(new Category("IT Feed Category"));
    Degree degree = degreeRepository.save(new Degree("IT Feed Degree", 3));
    Teacher teacherUser = new Teacher("it.feed.teacher@example.com", "it.feed.teacher@studymatch.com",
        "Feed Teacher", passwordEncoder.encode(PASSWORD));
    teacherUser.setMustChangePassword(false);
    teacherUser = teacherRepository.save(teacherUser);

    Subject subject = new Subject("ITFEED1", "IT Feed Databases", 6, category);
    subject.addDegree(degree, 1, 1);
    subject = subjectRepository.save(subject);
    SubjectEdition edition = new SubjectEdition(subject, year, Set.of(teacherUser));
    edition.addClassSection("T1");
    edition.assignTeacher("T1", teacherUser);
    edition = subjectEditionRepository.save(edition);
    ClassSection t1 = edition.getClassSection("T1");

    Room room = roomRepository.save(new Room("IT-FEED-C1", "ITFEED", 0, RoomType.CLASSROOM, 40, 0, 0, 2, 2));
    ahead = lesson(t1, TODAY.plusDays(10).atTime(9, 0), room);
    firstDay = lesson(t1, TODAY.minusDays(28).atTime(9, 0), room);
    tooOld = lesson(t1, TODAY.minusDays(29).atTime(9, 0), room);
    project = assignmentRepository.save(new Assignment(edition, "Feed project", AssignmentType.PROJECT,
        TODAY.plusDays(12), new BigDecimal("0.40"), null));

    anaStudent = new Student("it.feed.ana@example.com", "Ana Feed", passwordEncoder.encode(PASSWORD), degree, 1);
    anaStudent.setMustChangePassword(false);
    anaStudent.setPersonalityProfile(new PersonalityProfile(0.5, 0.5, 0.5, 0.5, 0.5));
    anaStudent = studentRepository.save(anaStudent);
    anaStudent.generateInstitutionalEmail("studymatch.com");
    anaStudent = studentRepository.saveAndFlush(anaStudent);
    enrolmentRepository.save(new Enrolment(anaStudent, t1));

    Staff member = new Staff("it.feed.staff@example.com", "it.feed.staff@studymatch.com", "Feed Staff",
        passwordEncoder.encode(PASSWORD));
    member.setMustChangePassword(false);
    staffRepository.save(member);

    ana = loginAs(anaStudent.getInstitutionalEmail());
    teacher = loginAs("it.feed.teacher@studymatch.com");
    staff = loginAs("it.feed.staff@studymatch.com");
  }

  private Lesson lesson(ClassSection section, LocalDateTime start, Room room) {
    return lessonRepository.save(new Lesson(section, start, start.plusHours(2), room, 0));
  }

  private MockHttpSession loginAs(String email) throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  // the token is the last part of the link, before .ics
  private String subscribe(MockHttpSession session) throws Exception {
    MvcResult result = mockMvc.perform(post("/calendar/subscription").with(csrf()).session(session))
        .andExpect(status().isOk())
        .andReturn();
    String url = JsonPath.read(result.getResponse().getContentAsString(), "$.url");
    return url.substring(url.lastIndexOf('/') + 1, url.length() - ".ics".length());
  }

  private String feed(String token) throws Exception {
    return mockMvc.perform(get("/calendar/feed/" + token + ".ics"))
        .andExpect(status().isOk())
        .andExpect(content().contentTypeCompatibleWith("text/calendar"))
        .andReturn().getResponse().getContentAsString();
  }

  @Test
  @DisplayName("with no link yet it says so, a new one comes back once as a link through the frontend, and after "
      + "that it only says there is one")
  void subscribe() throws Exception {
    mockMvc.perform(get("/calendar/subscription").session(ana))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.subscribed").value(false));

    mockMvc.perform(post("/calendar/subscription").with(csrf()).session(ana))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.subscribed").value(true))
        .andExpect(jsonPath("$.url").value(startsWith("http://localhost:5173/api/calendar/feed/")))
        .andExpect(jsonPath("$.url").value(endsWith(".ics")));

    mockMvc.perform(get("/calendar/subscription").session(ana))
        .andExpect(jsonPath("$.subscribed").value(true))
        .andExpect(jsonPath("$.url").value(nullValue()));
  }

  @Test
  @DisplayName("the feed needs no login and has the calendar's events from 4 weeks back, the first day included "
      + "(boundary)")
  void feedWithoutLogin() throws Exception {
    // Act
    String ics = feed(subscribe(ana));

    // Assert
    assertTrue(ics.startsWith("BEGIN:VCALENDAR\r\n"));
    assertTrue(ics.contains("UID:lesson-" + ahead.getId() + "@studymatch\r\n"));
    assertTrue(ics.contains("UID:lesson-" + firstDay.getId() + "@studymatch\r\n"));
    assertFalse(ics.contains("UID:lesson-" + tooOld.getId() + "@studymatch\r\n"));
    assertTrue(ics.contains("UID:assignment-" + project.getId() + "@studymatch\r\n"));
    assertTrue(ics.contains("SUMMARY:IT Feed Databases: Feed project\r\n"));
    assertTrue(ics.contains("LOCATION:IT-FEED-C1\r\n"));
  }

  @Test
  @DisplayName("no other user's personal data goes in the feed, not even the student's own name")
  void noPersonalData() throws Exception {
    // Act
    String ics = feed(subscribe(ana));

    // Assert
    assertFalse(ics.contains("Feed Teacher"));
    assertFalse(ics.contains("Ana Feed"));
    assertFalse(ics.contains("@studymatch.com"));
  }

  @Test
  @DisplayName("a teacher's feed has the lessons of the classes they teach")
  void teacherFeed() throws Exception {
    // Act
    String ics = feed(subscribe(teacher));

    // Assert
    assertTrue(ics.contains("UID:lesson-" + ahead.getId() + "@studymatch\r\n"));
    assertTrue(ics.contains("UID:assignment-" + project.getId() + "@studymatch\r\n"));
  }

  @Test
  @DisplayName("a lesson Staff made by hand, with no end or room, still goes in the feed with only its start")
  void lessonWithoutEnd() throws Exception {
    // Arrange
    Lesson byHand = lessonRepository.save(new Lesson(ahead.getClassSection(), TODAY.plusDays(3).atTime(14, 0)));

    // Act
    String ics = feed(subscribe(ana));

    // Assert
    assertTrue(ics.contains("UID:lesson-" + byHand.getId() + "@studymatch\r\n"));
  }

  @Test
  @DisplayName("two rooms with the same assignment at the same time are two events, each with its session's uid")
  void parallelSessions() throws Exception {
    // Arrange
    LocalDateTime start = TODAY.plusDays(5).atTime(10, 0);
    Room other = roomRepository.save(new Room("IT-FEED-C2", "ITFEED", 0, RoomType.CLASSROOM, 40, 2, 0, 2, 2));
    Student bea = studentRepository.save(new Student("it.feed.bea@example.com", "Bea Feed",
        passwordEncoder.encode(PASSWORD), anaStudent.getDegree(), 1));
    EvaluationSession first = evaluationSessionRepository.save(new EvaluationSession(project, start,
        start.plusHours(2), ahead.getRoom(), List.of(anaStudent)));
    EvaluationSession second = evaluationSessionRepository.save(new EvaluationSession(project, start,
        start.plusHours(2), other, List.of(bea)));

    // Act
    String ics = feed(subscribe(teacher));

    // Assert
    assertTrue(ics.contains("UID:evaluation-session-" + first.getId() + "@studymatch\r\n"));
    assertTrue(ics.contains("UID:evaluation-session-" + second.getId() + "@studymatch\r\n"));
  }

  @Test
  @DisplayName("a new link replaces the old one, which is then a 404 with no body")
  void newLinkReplacesOld() throws Exception {
    // Arrange
    String old = subscribe(ana);

    // Act
    String current = subscribe(ana);

    // Assert
    mockMvc.perform(get("/calendar/feed/" + old + ".ics"))
        .andExpect(status().isNotFound())
        .andExpect(content().string(""));
    feed(current);
  }

  @Test
  @DisplayName("a link that was never made is a 404 with no body")
  void wrongLink() throws Exception {
    mockMvc.perform(get("/calendar/feed/" + Tokens.newToken() + ".ics"))
        .andExpect(status().isNotFound())
        .andExpect(content().string(""));
  }

  @Test
  @DisplayName("a blocked account's link stops working")
  void blockedAccount() throws Exception {
    // Arrange
    String token = subscribe(ana);
    Student blocked = studentRepository.findById(anaStudent.getNumber()).orElseThrow();
    blocked.block("test");
    studentRepository.saveAndFlush(blocked);

    // Act + Assert
    mockMvc.perform(get("/calendar/feed/" + token + ".ics"))
        .andExpect(status().isNotFound());
  }

  @Test
  @DisplayName("only the token's hash is stored")
  void onlyTheHash() throws Exception {
    // Act
    String token = subscribe(ana);

    // Assert
    assertTrue(userRepository.findByCalendarTokenHash(Tokens.hash(token)).isPresent());
    assertTrue(userRepository.findByCalendarTokenHash(token).isEmpty());
  }

  @Test
  @DisplayName("Staff has no calendar to subscribe to, and making a link needs a login")
  void staffAndAnonymous() throws Exception {
    mockMvc.perform(get("/calendar/subscription").session(staff))
        .andExpect(status().isForbidden());
    mockMvc.perform(post("/calendar/subscription").with(csrf()).session(staff))
        .andExpect(status().isForbidden());
    mockMvc.perform(post("/calendar/subscription").with(csrf()))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
  }

}
