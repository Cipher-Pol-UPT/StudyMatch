package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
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

import com.studymatch.enums.RoomType;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Category;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Degree;
import com.studymatch.models.Room;
import com.studymatch.models.Schedule;
import com.studymatch.models.ScheduleEntry;
import com.studymatch.models.Staff;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.models.UnavailableSlot;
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
import com.studymatch.repositories.UnavailableSlotRepository;

// everything that answers without running the solver: the checklist, the refusals and reading a draft.
// GenerateScheduleRunIntegrationTest runs it
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class GenerateScheduleIntegrationTest {

  private static final String PASSWORD = "Test1234";
  // far in the future so it's newer than any real year in the test database
  private static final int YEAR = 2098;
  private static final String PATH = "/academic-years/" + YEAR + "/semesters/1/schedule";
  private static final String TEACHER = "it.genschedule.a@studymatch.com";

  @Autowired
  private MockMvc mockMvc;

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
  private UnavailableSlotRepository unavailableSlotRepository;

  @Autowired
  private ScheduleRepository scheduleRepository;

  private AcademicYear current;
  private Category category;
  private Degree degree;
  private Teacher teacherA;
  private SubjectEdition edition;
  private Room classroom;
  private MockHttpSession staff;

  // semester 1 has one subject, a 2-hour class and a 90-minute lab, in classes T1 (teacher A) and T2 (teacher B),
  // and a classroom and a lab for it. the year before is older, so it isn't current
  @BeforeEach
  void setUp() throws Exception {
    academicYearRepository.save(new AcademicYear(YEAR - 1));
    current = new AcademicYear(YEAR);
    current.setSemesters(LocalDate.of(YEAR, 9, 15), LocalDate.of(YEAR + 1, 1, 31), LocalDate.of(YEAR + 1, 2, 15),
        LocalDate.of(YEAR + 1, 6, 30));
    current = academicYearRepository.save(current);
    category = categoryRepository.save(new Category("IT Generate Schedule Category"));
    degree = degreeRepository.save(new Degree("IT Generate Schedule Degree", 3));

    Teacher a = new Teacher("it.genschedule.a@example.com", TEACHER, "Schedule Teacher A",
        passwordEncoder.encode(PASSWORD));
    a.setMustChangePassword(false);
    teacherA = teacherRepository.save(a);
    Teacher b = teacherRepository.save(new Teacher("it.genschedule.b@example.com",
        "it.genschedule.b@studymatch.com", "Schedule Teacher B", "hash"));

    Subject subject = new Subject("ITGS1", "IT Generate Schedule 1", 6, category);
    subject.addDegree(degree, 1, 1);
    subject.setWeeklySessions(List.of(new WeeklySession(120, RoomType.CLASSROOM), new WeeklySession(90, RoomType.LAB)));
    subject = subjectRepository.save(subject);
    SubjectEdition newEdition = new SubjectEdition(subject, current, Set.of(teacherA, b));
    newEdition.addClassSection("T1");
    newEdition.addClassSection("T2");
    newEdition.assignTeacher("T1", teacherA);
    newEdition.assignTeacher("T2", b);
    edition = subjectEditionRepository.save(newEdition);

    classroom = roomRepository.save(new Room("IT-GS-C1", "ITGS", 0, RoomType.CLASSROOM, 40, 0, 0, 2, 2));
    roomRepository.save(new Room("IT-GS-L1", "ITGS", 0, RoomType.LAB, 30, 4, 0, 2, 2));

    Staff member = new Staff("it.genschedule.staff@example.com", "it.genschedule.staff@studymatch.com",
        "Schedule Staff", passwordEncoder.encode(PASSWORD));
    member.setMustChangePassword(false);
    staffRepository.save(member);
    staff = loginAs("it.genschedule.staff@studymatch.com");
  }

  private MockHttpSession loginAs(String email) throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  // a second subject in semester 1 without a weekly plan, whose class T1 has no teacher
  private void addSubjectWithoutPlan() {
    Subject subject = new Subject("ITGS2", "IT Generate Schedule 2", 6, category);
    subject.addDegree(degree, 1, 1);
    subject = subjectRepository.save(subject);
    SubjectEdition newEdition = new SubjectEdition(subject, current, Set.of(teacherA));
    newEdition.addClassSection("T1");
    subjectEditionRepository.save(newEdition);
  }

  private ClassSection section(String code) {
    return edition.getClassSections().stream().filter(s -> s.getCode().equals(code)).findFirst().orElseThrow();
  }

  @Test
  @DisplayName("A semester with plans, teachers and rooms has an empty checklist")
  void readySemester() throws Exception {
    // Act + Assert
    mockMvc.perform(get(PATH + "/check").session(staff))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(0));
  }

  @Test
  @DisplayName("The checklist lists subjects without a plan, then classes without a teacher, then missing room types")
  void checklistInOrder() throws Exception {
    // Arrange: and a third subject that needs an auditorium. the seed's auditoriums go inactive, rolled back after
    roomRepository.findAll().stream().filter(r -> r.getType() == RoomType.AUDITORIUM)
        .forEach(r -> r.setActive(false));
    addSubjectWithoutPlan();
    Subject subject = new Subject("ITGS3", "IT Generate Schedule 3", 6, category);
    subject.addDegree(degree, 2, 1);
    subject.setWeeklySessions(List.of(new WeeklySession(60, RoomType.AUDITORIUM)));
    subject = subjectRepository.save(subject);
    SubjectEdition third = new SubjectEdition(subject, current, Set.of(teacherA));
    third.addClassSection("T1");
    third.assignTeacher("T1", teacherA);
    subjectEditionRepository.save(third);

    // Act + Assert
    mockMvc.perform(get(PATH + "/check").session(staff))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(3))
        .andExpect(jsonPath("$[0].code").value("SUBJECT_WITHOUT_WEEKLY_PLAN"))
        .andExpect(jsonPath("$[0].params.subject").value("IT Generate Schedule 2"))
        .andExpect(jsonPath("$[1].code").value("SECTION_WITHOUT_TEACHER"))
        .andExpect(jsonPath("$[1].params.subject").value("IT Generate Schedule 2"))
        .andExpect(jsonPath("$[1].params.classSection").value("T1"))
        .andExpect(jsonPath("$[2].code").value("NO_ROOM_OF_TYPE"))
        .andExpect(jsonPath("$[2].params.roomType").value("AUDITORIUM"));
  }

  @Test
  @DisplayName("A teacher free for fewer minutes than they teach is listed, with both numbers")
  void teacherWithoutEnoughTime() throws Exception {
    // Arrange: teacher A teaches 210 minutes a week and is free only Monday 8:00 to 10:30
    List<UnavailableSlot> slots = new ArrayList<>();
    for (DayOfWeek day : List.of(DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY,
        DayOfWeek.FRIDAY)) {
      for (LocalTime t = LocalTime.of(8, 0); t.isBefore(LocalTime.of(20, 0)); t = t.plusMinutes(30)) {
        if (day != DayOfWeek.MONDAY || !t.isBefore(LocalTime.of(10, 30))) {
          slots.add(new UnavailableSlot(teacherA, current, day, t));
        }
      }
    }
    unavailableSlotRepository.saveAll(slots);

    // Act + Assert
    mockMvc.perform(get(PATH + "/check").session(staff))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].code").value("NOT_ENOUGH_FREE_SLOTS"))
        .andExpect(jsonPath("$[0].params.teacherNumber").value(teacherA.getNumber()))
        .andExpect(jsonPath("$[0].params.teacher").value("Schedule Teacher A"))
        .andExpect(jsonPath("$[0].params.neededMinutes").value(210))
        .andExpect(jsonPath("$[0].params.freeMinutes").value(150));
  }

  @Test
  @DisplayName("Generating with something on the checklist is refused with the list")
  void generateNotReady() throws Exception {
    // Arrange
    addSubjectWithoutPlan();

    // Act + Assert
    mockMvc.perform(post(PATH + "/generations").with(csrf()).session(staff))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("SCHEDULE_NOT_READY"))
        .andExpect(jsonPath("$.params.problems.length()").value(2))
        .andExpect(jsonPath("$.params.problems[0].code").value("SUBJECT_WITHOUT_WEEKLY_PLAN"));
  }

  // the test limit is 1 s, so 1 and 600 are the limits; GenerateScheduleRunIntegrationTest starts both
  @ParameterizedTest(name = "{0} seconds")
  @ValueSource(ints = { 0, 601 })
  @DisplayName("A time limit under the default or over 10 minutes is refused")
  void secondsOutOfRange(int seconds) throws Exception {
    // Act + Assert
    mockMvc.perform(post(PATH + "/generations").with(csrf()).session(staff).param("seconds", String.valueOf(seconds)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("INVALID_SCHEDULE_SECONDS"))
        .andExpect(jsonPath("$.params.min").value(1))
        .andExpect(jsonPath("$.params.max").value(600));
  }

  @ParameterizedTest(name = "semester {0}")
  @ValueSource(ints = { 0, 3 })
  @DisplayName("A semester other than 1 or 2 doesn't exist")
  void unknownSemester(int semester) throws Exception {
    // Act + Assert
    mockMvc.perform(get("/academic-years/" + YEAR + "/semesters/" + semester + "/schedule/check").session(staff))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("NOT_FOUND"));
  }

  @Test
  @DisplayName("An older year can't be generated")
  void olderYear() throws Exception {
    // Act + Assert
    mockMvc.perform(post("/academic-years/" + (YEAR - 1) + "/semesters/1/schedule/generations").with(csrf())
        .session(staff))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ACADEMIC_YEAR_NOT_CURRENT"));
  }

  @Test
  @DisplayName("The current year without semester dates can't be generated")
  void noSemesterDates() throws Exception {
    // Arrange: a newer year, so it's the current one
    academicYearRepository.save(new AcademicYear(YEAR + 1));

    // Act + Assert
    mockMvc.perform(get("/academic-years/" + (YEAR + 1) + "/semesters/1/schedule/check").session(staff))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("SEMESTER_DATES_MISSING"));
  }

  @Test
  @DisplayName("A semester no class is taught in has nothing to schedule")
  void nothingToSchedule() throws Exception {
    // Act + Assert
    mockMvc.perform(post("/academic-years/" + YEAR + "/semesters/2/schedule/generations").with(csrf())
        .session(staff))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("NOTHING_TO_SCHEDULE"));
  }

  @Test
  @DisplayName("Only Staff generates timetables")
  void teacherForbidden() throws Exception {
    // Arrange
    MockHttpSession teacher = loginAs(TEACHER);

    // Act + Assert
    mockMvc.perform(get(PATH + "/check").session(teacher))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
  }

  @Test
  @DisplayName("Reading a semester without a draft or a run is not found")
  void nothingGeneratedYet() throws Exception {
    // Act + Assert
    mockMvc.perform(get(PATH).session(staff))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    mockMvc.perform(get("/academic-years/" + (YEAR - 1) + "/semesters/2/schedule/generations/latest").session(staff))
        .andExpect(status().isNotFound());
  }

  @Test
  @DisplayName("The draft comes with its penalty and each session's class, teacher, student sets, room and time")
  void readDraft() throws Exception {
    // Arrange
    scheduleRepository.save(new Schedule(current, 1, 4, 2, 10, LocalDateTime.of(YEAR, 9, 1, 12, 0),
        List.of(new ScheduleEntry(section("T1"), 0, classroom, DayOfWeek.TUESDAY, LocalTime.of(9, 0),
            LocalTime.of(11, 0)))));

    // Act + Assert
    mockMvc.perform(get(PATH).session(staff))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("DRAFT"))
        .andExpect(jsonPath("$.days").value(4))
        .andExpect(jsonPath("$.gaps").value(2))
        .andExpect(jsonPath("$.seconds").value(10))
        .andExpect(jsonPath("$.entries.length()").value(1))
        .andExpect(jsonPath("$.entries[0].subject").value("IT Generate Schedule 1"))
        .andExpect(jsonPath("$.entries[0].classSection").value("T1"))
        .andExpect(jsonPath("$.entries[0].teacher").value("Schedule Teacher A"))
        .andExpect(jsonPath("$.entries[0].studentSets[0].degree").value("IT Generate Schedule Degree"))
        .andExpect(jsonPath("$.entries[0].studentSets[0].curricularYear").value(1))
        .andExpect(jsonPath("$.entries[0].room").value("IT-GS-C1"))
        .andExpect(jsonPath("$.entries[0].day").value("TUESDAY"))
        .andExpect(jsonPath("$.entries[0].start").value("09:00"))
        .andExpect(jsonPath("$.entries[0].end").value("11:00"));
  }

}
