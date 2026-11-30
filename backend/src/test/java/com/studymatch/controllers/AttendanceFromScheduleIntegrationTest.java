package com.studymatch.controllers;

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

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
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
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.enums.RoomType;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Category;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Degree;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Lesson;
import com.studymatch.models.Room;
import com.studymatch.models.Staff;
import com.studymatch.models.Student;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.repositories.AbsenceRepository;
import com.studymatch.repositories.AcademicYearRepository;
import com.studymatch.repositories.CategoryRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.EnrolmentRepository;
import com.studymatch.repositories.LessonRepository;
import com.studymatch.repositories.RoomRepository;
import com.studymatch.repositories.StaffRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AttendanceFromScheduleIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String STAFF = "it.schedattend.staff@studymatch.com";
  private static final String MONDAY = "2026-11-09T09:00";
  private static final String TUESDAY = "2026-11-10T14:00";
  private static final String EXTRA = "2026-11-11T18:30";

  @Autowired private MockMvc mockMvc;
  @Autowired private PasswordEncoder passwordEncoder;
  @Autowired private StaffRepository staffRepository;
  @Autowired private TeacherRepository teacherRepository;
  @Autowired private DegreeRepository degreeRepository;
  @Autowired private CategoryRepository categoryRepository;
  @Autowired private SubjectRepository subjectRepository;
  @Autowired private AcademicYearRepository academicYearRepository;
  @Autowired private SubjectEditionRepository subjectEditionRepository;
  @Autowired private StudentRepository studentRepository;
  @Autowired private EnrolmentRepository enrolmentRepository;
  @Autowired private LessonRepository lessonRepository;
  @Autowired private AbsenceRepository absenceRepository;
  @Autowired private RoomRepository roomRepository;

  private SubjectEdition edition;
  private SubjectEdition other;
  private ClassSection t1;
  private Room room;
  private Student ana;

  // T1 has two published lessons (monday and tuesday) and one coming tomorrow, T2 has one on monday
  @BeforeEach
  void setUp() {
    Staff staff = new Staff("it.schedattend.staff@example.com", STAFF, "Test Staff", passwordEncoder.encode(PASSWORD));
    staff.setMustChangePassword(false);
    staffRepository.save(staff);
    Teacher teacher = teacherRepository.save(new Teacher("it.schedattend.teacher@example.com",
        "it.schedattend.teacher@studymatch.com", "Test Teacher", "hash"));
    Degree degree = degreeRepository.save(new Degree("IT Schedule Attendance Degree", 3));
    Category category = categoryRepository.save(new Category("IT Schedule Attendance Category"));
    AcademicYear year = academicYearRepository.save(new AcademicYear(2100));
    edition = edition(subjectRepository.save(new Subject("ITSCHAT1", "IT Schedule Attendance", 6, category)), year,
        teacher);
    other = edition(subjectRepository.save(new Subject("ITSCHAT2", "IT Schedule Attendance Other", 6, category)),
        year, teacher);
    t1 = edition.getClassSection("T1");
    room = roomRepository.save(new Room("IT.SCHAT.1", "IT SCHAT", 0, RoomType.CLASSROOM, 30, "IT.SCHAT.1"));

    ana = studentRepository.save(new Student("it.schedattend.ana@example.com", "Ana Schedule", "hash", degree, 1));
    enrolmentRepository.save(new Enrolment(ana, t1));

    published(t1, LocalDateTime.parse(MONDAY));
    published(t1, LocalDateTime.parse(TUESDAY));
    published(t1, LocalDateTime.now().truncatedTo(ChronoUnit.MINUTES).plusDays(1));
    published(edition.getClassSection("T2"), LocalDateTime.parse(MONDAY));
  }

  private SubjectEdition edition(Subject subject, AcademicYear year, Teacher teacher) {
    SubjectEdition edition = new SubjectEdition(subject, year, Set.of(teacher));
    edition.addClassSection("T1");
    edition.addClassSection("T2");
    return subjectEditionRepository.save(edition);
  }

  // what publishing the timetable makes (#347): an end and a room
  private Lesson published(ClassSection classSection, LocalDateTime startsAt) {
    return lessonRepository.save(new Lesson(classSection, startsAt, startsAt.plusHours(2), room, 0));
  }

  private MockHttpSession login() throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + STAFF + "\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  private ResultActions lessons(SubjectEdition edition, String classSection) throws Exception {
    return mockMvc.perform(get("/subject-editions/" + edition.getId() + "/attendance/lessons")
        .param("classSection", classSection)
        .session(login()));
  }

  private ResultActions sheet(String startsAt) throws Exception {
    return mockMvc.perform(get("/subject-editions/" + edition.getId() + "/attendance")
        .param("classSection", "T1")
        .param("startsAt", startsAt)
        .session(login()));
  }

  private ResultActions register(String startsAt, String absences) throws Exception {
    return mockMvc.perform(put("/subject-editions/" + edition.getId() + "/attendance").with(csrf())
        .session(login())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"classSection\":\"T1\",\"startsAt\":\"" + startsAt + "\",\"absences\":[" + absences + "]}"));
  }

  private ResultActions deleteLesson(String startsAt) throws Exception {
    return mockMvc.perform(delete("/subject-editions/" + edition.getId() + "/attendance").with(csrf())
        .param("classSection", "T1")
        .param("startsAt", startsAt)
        .session(login()));
  }

  private String anaAbsent() {
    return "{\"studentNumber\":" + ana.getNumber() + ",\"justified\":false}";
  }

  private Optional<Lesson> lessonAt(String startsAt) {
    return lessonRepository.findByClassSectionAndStartsAt(t1, LocalDateTime.parse(startsAt));
  }

  @Test
  @DisplayName("The class's lessons that started come newest first, with their end and room, none registered")
  void listsHeldLessonsNewestFirst() throws Exception {
    // Act
    ResultActions result = lessons(edition, "T1");

    // Assert - tomorrow's isn't there, and neither is T2's
    result.andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(2))
        .andExpect(jsonPath("$[0].startsAt").value("2026-11-10T14:00:00"))
        .andExpect(jsonPath("$[0].endsAt").value("2026-11-10T16:00:00"))
        .andExpect(jsonPath("$[0].room").value("IT.SCHAT.1"))
        .andExpect(jsonPath("$[0].recorded").value(false))
        .andExpect(jsonPath("$[1].startsAt").value("2026-11-09T09:00:00"));
  }

  @Test
  @DisplayName("A lesson starting this minute is listed already")
  void listsLessonStartingNow() throws Exception {
    // Arrange
    LocalDateTime now = LocalDateTime.now().truncatedTo(ChronoUnit.MINUTES);
    published(t1, now);

    // Act
    ResultActions result = lessons(edition, "T1");

    // Assert
    result.andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(3))
        .andExpect(jsonPath("$[0].startsAt").value(now.toString() + ":00"));
  }

  @Test
  @DisplayName("Registering a published lesson reuses it, nobody absent still marks it registered")
  void registersPublishedLesson() throws Exception {
    // Arrange
    long before = lessonRepository.count();

    // Act
    ResultActions result = register(TUESDAY, "");

    // Assert
    result.andExpect(status().isOk()).andExpect(jsonPath("$.recorded").value(true));
    assertEquals(before, lessonRepository.count());
    assertTrue(lessonAt(TUESDAY).orElseThrow().isAttendanceRegistered());
    lessons(edition, "T1")
        .andExpect(jsonPath("$[0].recorded").value(true))
        .andExpect(jsonPath("$[1].recorded").value(false));
  }

  @Test
  @DisplayName("The sheet of a published lesson nobody registered shows nothing recorded")
  void sheetOfUnregisteredPublishedLesson() throws Exception {
    // Act
    ResultActions result = sheet(MONDAY);

    // Assert
    result.andExpect(status().isOk())
        .andExpect(jsonPath("$.recorded").value(false))
        .andExpect(jsonPath("$.students[0].absent").value(false));
  }

  @Test
  @DisplayName("An extra lesson at another time is created without a room and listed among the others")
  void extraLessonIsListed() throws Exception {
    // Act
    register(EXTRA, anaAbsent()).andExpect(status().isOk());

    // Assert
    Lesson extra = lessonAt(EXTRA).orElseThrow();
    assertFalse(extra.isPublished());
    lessons(edition, "T1")
        .andExpect(jsonPath("$.length()").value(3))
        .andExpect(jsonPath("$[0].startsAt").value("2026-11-11T18:30:00"))
        .andExpect(jsonPath("$[0].endsAt").doesNotExist())
        .andExpect(jsonPath("$[0].room").doesNotExist())
        .andExpect(jsonPath("$[0].recorded").value(true));
  }

  @Test
  @DisplayName("A published lesson that hasn't started can't be registered")
  void futurePublishedLessonRefused() throws Exception {
    // Arrange
    String tomorrow = LocalDateTime.now().truncatedTo(ChronoUnit.MINUTES).plusDays(1).toString();

    // Act
    ResultActions result = register(tomorrow, "");

    // Assert
    result.andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("LESSON_IN_FUTURE"));
  }

  @Test
  @DisplayName("A class of another edition gives CLASS_SECTION_NOT_IN_SUBJECT_EDITION, a missing edition NOT_FOUND")
  void unknownClassOrEdition() throws Exception {
    // Act + Assert
    lessons(edition, "T9").andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("CLASS_SECTION_NOT_IN_SUBJECT_EDITION"));
    mockMvc.perform(get("/subject-editions/0/attendance/lessons").param("classSection", "T1").session(login()))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("NOT_FOUND"));
  }

  @Test
  @DisplayName("Another edition's class with the same code doesn't see these lessons")
  void otherEditionHasItsOwnLessons() throws Exception {
    // Act + Assert
    lessons(other, "T1").andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
  }

  @Test
  @DisplayName("Deleting a published lesson keeps it on the timetable, only its absences and record go")
  void deletePublishedLessonKeepsIt() throws Exception {
    // Arrange
    register(MONDAY, anaAbsent()).andExpect(status().isOk());

    // Act
    ResultActions result = deleteLesson(MONDAY);

    // Assert
    result.andExpect(status().isNoContent());
    Lesson monday = lessonAt(MONDAY).orElseThrow();
    assertFalse(monday.isAttendanceRegistered());
    assertEquals(0, absenceRepository.findByLesson(monday).size());
    sheet(MONDAY).andExpect(jsonPath("$.recorded").value(false));
  }

  @Test
  @DisplayName("Deleting an extra lesson removes it")
  void deleteExtraLessonRemovesIt() throws Exception {
    // Arrange
    register(EXTRA, anaAbsent()).andExpect(status().isOk());

    // Act
    ResultActions result = deleteLesson(EXTRA);

    // Assert
    result.andExpect(status().isNoContent());
    assertTrue(lessonAt(EXTRA).isEmpty());
    lessons(edition, "T1").andExpect(jsonPath("$.length()").value(2));
  }

  @Test
  @DisplayName("Without logging in it's 401")
  void notLoggedIn() throws Exception {
    // Act + Assert
    mockMvc.perform(get("/subject-editions/" + edition.getId() + "/attendance/lessons").param("classSection", "T1"))
        .andExpect(status().isUnauthorized());
  }

}
