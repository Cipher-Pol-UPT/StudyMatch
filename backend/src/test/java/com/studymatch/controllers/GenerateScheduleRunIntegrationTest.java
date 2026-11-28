package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.fail;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Random;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.jayway.jsonpath.JsonPath;
import com.studymatch.enums.RoomType;
import com.studymatch.enums.ScheduleStatus;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Category;
import com.studymatch.models.Degree;
import com.studymatch.models.Room;
import com.studymatch.models.Schedule;
import com.studymatch.models.Staff;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.models.WeeklySession;
import com.studymatch.repositories.AcademicYearRepository;
import com.studymatch.repositories.CategoryRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.RoomRepository;
import com.studymatch.repositories.ScheduleRepository;
import com.studymatch.repositories.StaffRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;
import com.studymatch.scheduling.LnsSolver;
import com.studymatch.scheduling.Timetable;
import com.studymatch.scheduling.TimetableBudget;
import com.studymatch.scheduling.TimetableProblem;
import com.studymatch.scheduling.TimetableSolver;

// not @Transactional like the other integration tests: the solver runs on its own thread and only sees committed
// data, so this one saves for real and deletes everything afterwards
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class GenerateScheduleRunIntegrationTest {

  private static final String PASSWORD = "Test1234";
  // far in the future so it's newer than any real year in the test database
  private static final int YEAR = 2099;
  private static final String PATH = "/academic-years/" + YEAR + "/semesters/1/schedule";

  // the real solver behind a gate, so a run can be held RUNNING or made to find nothing
  static class GatedSolver implements TimetableSolver {

    private final TimetableSolver real = new LnsSolver();
    private volatile CountDownLatch gate = new CountDownLatch(0);
    private volatile boolean findNothing;

    @Override
    public Optional<Timetable> solve(TimetableProblem problem, TimetableBudget budget, Random random) {
      try {
        gate.await(10, TimeUnit.SECONDS);
      } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
        return Optional.empty();
      }
      return findNothing ? Optional.empty() : real.solve(problem, budget, random);
    }

  }

  @TestConfiguration
  static class GatedSolverConfig {

    @Bean
    @Primary
    GatedSolver gatedSolver() {
      return new GatedSolver();
    }

  }

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private GatedSolver solver;

  @Autowired
  private PasswordEncoder passwordEncoder;

  @Autowired
  private StaffRepository staffRepository;

  @Autowired
  private TeacherRepository teacherRepository;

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

  private AcademicYear year;
  private Category category;
  private Degree degree;
  private List<Teacher> teachers;
  private Subject subject;
  private SubjectEdition edition;
  private List<Room> rooms;
  private Staff member;
  private MockHttpSession staff;

  // one subject, a 2-hour class and a 90-minute lab, in classes T1 and T2, with a classroom and a lab
  @BeforeEach
  void setUp() throws Exception {
    solver.gate = new CountDownLatch(0);
    solver.findNothing = false;

    AcademicYear newYear = new AcademicYear(YEAR);
    newYear.setSemesters(LocalDate.of(YEAR, 9, 15), LocalDate.of(YEAR + 1, 1, 31), LocalDate.of(YEAR + 1, 2, 15),
        LocalDate.of(YEAR + 1, 6, 30));
    year = academicYearRepository.save(newYear);
    category = categoryRepository.save(new Category("IT Schedule Run Category"));
    degree = degreeRepository.save(new Degree("IT Schedule Run Degree", 3));
    teachers = List.of(
        teacherRepository.save(new Teacher("it.schedulerun.a@example.com", "it.schedulerun.a@studymatch.com",
            "Run Teacher A", "hash")),
        teacherRepository.save(new Teacher("it.schedulerun.b@example.com", "it.schedulerun.b@studymatch.com",
            "Run Teacher B", "hash")));

    Subject newSubject = new Subject("ITSRUN1", "IT Schedule Run Subject", 6, category);
    newSubject.addDegree(degree, 1, 1);
    newSubject.setWeeklySessions(List.of(new WeeklySession(120, RoomType.CLASSROOM),
        new WeeklySession(90, RoomType.LAB)));
    subject = subjectRepository.save(newSubject);
    SubjectEdition newEdition = new SubjectEdition(subject, year, Set.copyOf(teachers));
    newEdition.addClassSection("T1");
    newEdition.addClassSection("T2");
    newEdition.assignTeacher("T1", teachers.get(0));
    newEdition.assignTeacher("T2", teachers.get(1));
    edition = subjectEditionRepository.save(newEdition);
    rooms = List.of(
        roomRepository.save(new Room("IT-SRUN-C1", "ITSR", 0, RoomType.CLASSROOM, 40, 0, 0, 2, 2)),
        roomRepository.save(new Room("IT-SRUN-L1", "ITSR", 0, RoomType.LAB, 30, 4, 0, 2, 2)));

    Staff newStaff = new Staff("it.schedulerun.staff@example.com", "it.schedulerun.staff@studymatch.com",
        "Run Staff", passwordEncoder.encode(PASSWORD));
    newStaff.setMustChangePassword(false);
    member = staffRepository.save(newStaff);
    staff = login();
  }

  // the reverse of the set-up, once nothing is running that could still save a draft
  @AfterEach
  void cleanUp() throws Exception {
    solver.gate.countDown();
    MvcResult latest = mockMvc.perform(get(PATH + "/generations/latest").session(staff)).andReturn();
    if (latest.getResponse().getStatus() == 200) {
      awaitFinished(JsonPath.read(latest.getResponse().getContentAsString(), "$.id"));
    }
    for (ScheduleStatus status : ScheduleStatus.values()) {
      scheduleRepository.findByAcademicYearAndSemesterAndStatus(year, 1, status)
          .ifPresent(scheduleRepository::delete);
    }
    subjectEditionRepository.delete(edition);
    subjectRepository.delete(subject);
    categoryRepository.delete(category);
    degreeRepository.delete(degree);
    roomRepository.deleteAll(rooms);
    teacherRepository.deleteAll(teachers);
    staffRepository.delete(member);
    academicYearRepository.delete(year);
  }

  private MockHttpSession login() throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"it.schedulerun.staff@studymatch.com\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  private String start(String seconds) throws Exception {
    MvcResult result = mockMvc.perform(post(PATH + "/generations").with(csrf()).session(staff)
        .param("seconds", seconds))
        .andExpect(status().isAccepted())
        .andExpect(jsonPath("$.status").value("RUNNING"))
        .andReturn();
    return JsonPath.read(result.getResponse().getContentAsString(), "$.id");
  }

  // asks for the run the way the page does, until it isn't RUNNING
  private String awaitFinished(String id) throws Exception {
    for (int i = 0; i < 200; i++) {
      String body = mockMvc.perform(get(PATH + "/generations/" + id).session(staff))
          .andExpect(status().isOk())
          .andReturn().getResponse().getContentAsString();
      if (!"RUNNING".equals(JsonPath.read(body, "$.status"))) {
        return body;
      }
      Thread.sleep(50);
    }
    return fail("the run was still RUNNING after 10 s");
  }

  private Long draftId() {
    return scheduleRepository.findByAcademicYearAndSemesterAndStatus(year, 1, ScheduleStatus.DRAFT).orElseThrow()
        .getId();
  }

  @Test
  @DisplayName("A run answers RUNNING at once, refuses a second one meanwhile, and saves the draft when it's done")
  void generatesInTheBackground() throws Exception {
    // Arrange: the solver waits until the test lets it go
    solver.gate = new CountDownLatch(1);

    // Act
    String id = start("1");
    mockMvc.perform(post(PATH + "/generations").with(csrf()).session(staff))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("SCHEDULE_ALREADY_GENERATING"));
    mockMvc.perform(get(PATH + "/generations/latest").session(staff))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.id").value(id))
        .andExpect(jsonPath("$.status").value("RUNNING"));
    solver.gate.countDown();
    String finished = awaitFinished(id);

    // Assert: two classes of two sessions each, every one in one of the rooms
    assertEquals("DONE", JsonPath.read(finished, "$.status"));
    mockMvc.perform(get(PATH).session(staff))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("DRAFT"))
        .andExpect(jsonPath("$.seconds").value(1))
        .andExpect(jsonPath("$.entries.length()").value(4))
        .andExpect(jsonPath("$.entries[?(@.room != 'IT-SRUN-C1' && @.room != 'IT-SRUN-L1')]").isEmpty());
  }

  @Test
  @DisplayName("Generating again replaces the draft and leaves the published timetable as it was")
  void regenerateKeepsPublished() throws Exception {
    // Arrange: a first draft, published
    awaitFinished(start("1"));
    Schedule published = scheduleRepository.findById(draftId()).orElseThrow();
    published.publish();
    scheduleRepository.save(published);
    awaitFinished(start("1"));
    Long firstDraft = draftId();

    // Act
    String finished = awaitFinished(start("1"));

    // Assert
    assertEquals("DONE", JsonPath.read(finished, "$.status"));
    assertNotEquals(firstDraft, draftId());
    mockMvc.perform(get(PATH).session(staff).param("status", "PUBLISHED"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.id").value(published.getId()))
        .andExpect(jsonPath("$.entries.length()").value(4));
  }

  @Test
  @DisplayName("A run that finds nothing in time fails with double the limit to try again, and saves no draft")
  void nothingInTime() throws Exception {
    // Arrange
    solver.findNothing = true;

    // Act
    String finished = awaitFinished(start("1"));

    // Assert
    assertEquals("FAILED", JsonPath.read(finished, "$.status"));
    assertEquals("NO_SCHEDULE_IN_TIME", JsonPath.read(finished, "$.error"));
    assertEquals(Integer.valueOf(2), JsonPath.read(finished, "$.nextSeconds"));
    mockMvc.perform(get(PATH).session(staff)).andExpect(status().isNotFound());
  }

  @Test
  @DisplayName("At 10 minutes there's no longer limit left to try")
  void nothingAtTheMaximum() throws Exception {
    // Arrange
    solver.findNothing = true;

    // Act
    String finished = awaitFinished(start("600"));

    // Assert
    assertEquals("FAILED", JsonPath.read(finished, "$.status"));
    assertEquals(600, (int) JsonPath.read(finished, "$.seconds"));
    assertNull(JsonPath.read(finished, "$.nextSeconds"));
  }

  @Test
  @DisplayName("A run id that isn't the semester's latest is not found")
  void unknownRun() throws Exception {
    // Arrange
    awaitFinished(start("1"));

    // Act + Assert
    mockMvc.perform(get(PATH + "/generations/" + UUID.randomUUID()).session(staff))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("NOT_FOUND"));
  }

}
