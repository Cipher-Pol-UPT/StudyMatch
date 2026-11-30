package com.studymatch.controllers;

import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.TemporalAdjusters;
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
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.enums.AssignmentType;
import com.studymatch.enums.RoomType;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Category;
import com.studymatch.models.Assignment;
import com.studymatch.models.ClassSection;
import com.studymatch.models.EvaluationSession;
import com.studymatch.models.Degree;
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
import com.studymatch.repositories.EvaluationSessionRepository;
import com.studymatch.repositories.LessonRepository;
import com.studymatch.repositories.RoomRepository;
import com.studymatch.repositories.StaffRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;

// the lessons are saved by hand the way publishing makes them (#347), with an end and a room, in a week far in the
// future: Monday 14 September 2099
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ViewTimetableIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final LocalDate MONDAY = LocalDate.of(2099, 9, 14);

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

  private Teacher teacherA;
  private SubjectEdition edition;
  private Student ana;
  private ClassSection t1;
  private ClassSection t2;
  private Room classroom;
  private Room lab;
  private MockHttpSession staff;
  private MockHttpSession student;

  // one subject with T1 (teacher A) and T2 (teacher B). T1 has Monday 9:00 in the classroom and Wednesday 14:00 in
  // the lab; T2 has Tuesday 10:00 in the lab. Also: T1 the Monday after, and a lesson Staff made for attendance (#38)
  @BeforeEach
  void setUp() throws Exception {
    AcademicYear year = academicYearRepository.save(new AcademicYear(2099));
    Category category = categoryRepository.save(new Category("IT Timetable Category"));
    Degree degree = degreeRepository.save(new Degree("IT Timetable Degree", 3));
    Teacher a = new Teacher("it.timetable.a@example.com", "it.timetable.a@studymatch.com", "Timetable Teacher A",
        passwordEncoder.encode(PASSWORD));
    a.setMustChangePassword(false);
    teacherA = teacherRepository.save(a);
    Teacher teacherB = teacherRepository.save(new Teacher("it.timetable.b@example.com",
        "it.timetable.b@studymatch.com", "Timetable Teacher B", "hash"));

    Subject subject = new Subject("ITTT1", "IT Timetable 1", 6, category);
    subject.addDegree(degree, 1, 1);
    subject = subjectRepository.save(subject);
    edition = new SubjectEdition(subject, year, Set.of(teacherA, teacherB));
    edition.addClassSection("T1");
    edition.addClassSection("T2");
    edition.assignTeacher("T1", teacherA);
    edition.assignTeacher("T2", teacherB);
    edition = subjectEditionRepository.save(edition);
    t1 = edition.getClassSection("T1");
    t2 = edition.getClassSection("T2");

    classroom = roomRepository.save(new Room("IT-TT-C1", "ITTT", 0, RoomType.CLASSROOM, 40, "IT-TT-C1"));
    lab = roomRepository.save(new Room("IT-TT-L1", "ITTT", 0, RoomType.LAB, 30, "IT-TT-L1"));

    lesson(t1, MONDAY.atTime(9, 0), 120, classroom);
    lesson(t1, MONDAY.plusDays(2).atTime(14, 0), 90, lab);
    lesson(t2, MONDAY.plusDays(1).atTime(10, 0), 60, lab);
    lesson(t1, MONDAY.plusWeeks(1).atTime(9, 0), 120, classroom);
    lessonRepository.save(new Lesson(t1, MONDAY.plusDays(3).atTime(9, 0)));

    Staff member = new Staff("it.timetable.staff@example.com", "it.timetable.staff@studymatch.com",
        "Timetable Staff", passwordEncoder.encode(PASSWORD));
    member.setMustChangePassword(false);
    staffRepository.save(member);
    staff = loginAs("it.timetable.staff@studymatch.com");

    ana = new Student("it.timetable.ana@example.com", "Ana Timetable", passwordEncoder.encode(PASSWORD),
        degree, 1);
    ana.setMustChangePassword(false);
    ana.setPersonalityProfile(new PersonalityProfile(0.5, 0.5, 0.5, 0.5, 0.5));
    ana = studentRepository.save(ana);
    ana.generateInstitutionalEmail("studymatch.com");
    studentRepository.saveAndFlush(ana);
    student = loginAs(ana.getInstitutionalEmail());
  }

  private void lesson(ClassSection section, LocalDateTime start, int minutes, Room room) {
    lessonRepository.save(new Lesson(section, start, start.plusMinutes(minutes), room, 0));
  }

  private MockHttpSession loginAs(String email) throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  // T1 by its edition and code, the way the frontend knows it
  private String t1Path() {
    return "subject-editions/" + edition.getId() + "/class-sections/T1";
  }

  private ResultActions timetable(MockHttpSession as, String path, LocalDate week) throws Exception {
    return mockMvc.perform(get("/timetables/" + path).param("week", week.toString()).session(as));
  }

  @Test
  @DisplayName("a class section's week: its published lessons in order, with subject, teacher and room")
  void classSectionWeek() throws Exception {
    timetable(staff, t1Path(), MONDAY)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.weekStart").value(MONDAY.toString()))
        .andExpect(jsonPath("$.lessons", hasSize(2)))
        .andExpect(jsonPath("$.lessons[0].subjectCode").value("ITTT1"))
        .andExpect(jsonPath("$.lessons[0].subject").value("IT Timetable 1"))
        .andExpect(jsonPath("$.lessons[0].classSection").value("T1"))
        .andExpect(jsonPath("$.lessons[0].teacherNumber").value(teacherA.getNumber()))
        .andExpect(jsonPath("$.lessons[0].teacher").value("Timetable Teacher A"))
        .andExpect(jsonPath("$.lessons[0].room").value("IT-TT-C1"))
        .andExpect(jsonPath("$.lessons[0].roomId").value(classroom.getId()))
        .andExpect(jsonPath("$.lessons[0].startsAt").value(MONDAY + "T09:00:00"))
        .andExpect(jsonPath("$.lessons[0].endsAt").value(MONDAY + "T11:00:00"))
        .andExpect(jsonPath("$.lessons[1].room").value("IT-TT-L1"))
        .andExpect(jsonPath("$.lessons[1].startsAt").value(MONDAY.plusDays(2) + "T14:00:00"));
  }

  @Test
  @DisplayName("any day of the week gives the same week, from its Monday")
  void anyDayOfTheWeek() throws Exception {
    timetable(staff, t1Path(), MONDAY.plusDays(6))
        .andExpect(jsonPath("$.weekStart").value(MONDAY.toString()))
        .andExpect(jsonPath("$.lessons", hasSize(2)));
    timetable(staff, t1Path(), MONDAY.plusWeeks(1))
        .andExpect(jsonPath("$.lessons", hasSize(1)));
  }

  @Test
  @DisplayName("a teacher's week has only the classes they teach")
  void teacherWeek() throws Exception {
    timetable(staff, "teachers/" + teacherA.getNumber(), MONDAY)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.lessons", hasSize(2)))
        .andExpect(jsonPath("$.lessons[*].classSection").value(everyItem(is("T1"))));
  }

  @Test
  @DisplayName("a room's week is open to a student and never says who teaches")
  void roomWeekForAStudent() throws Exception {
    timetable(student, "rooms/" + lab.getId(), MONDAY)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.lessons", hasSize(2)))
        .andExpect(jsonPath("$.lessons[0].classSection").value("T2"))
        .andExpect(jsonPath("$.lessons[0].teacher").value(nullValue()))
        .andExpect(jsonPath("$.lessons[0].teacherNumber").value(nullValue()))
        .andExpect(jsonPath("$.lessons[1].classSection").value("T1"));
  }

  @Test
  @DisplayName("a room's week has its evaluation sessions, without the students; the other weeks have none")
  void roomWeekHasEvaluationSessions() throws Exception {
    Assignment exam = assignmentRepository.save(new Assignment(edition, "Test Exam", AssignmentType.EXAM,
        MONDAY.plusDays(3), new BigDecimal("0.5"), null));
    evaluationSessionRepository.save(new EvaluationSession(exam, MONDAY.plusDays(3).atTime(14, 0),
        MONDAY.plusDays(3).atTime(16, 0), lab, List.of(ana)));

    timetable(student, "rooms/" + lab.getId(), MONDAY)
        .andExpect(jsonPath("$.evaluationSessions", hasSize(1)))
        .andExpect(jsonPath("$.evaluationSessions[0].assignmentId").value(exam.getId()))
        .andExpect(jsonPath("$.evaluationSessions[0].assignment").value("Test Exam"))
        .andExpect(jsonPath("$.evaluationSessions[0].subjectCode").value("ITTT1"))
        .andExpect(jsonPath("$.evaluationSessions[0].startsAt").value(MONDAY.plusDays(3) + "T14:00:00"))
        .andExpect(jsonPath("$.evaluationSessions[0].endsAt").value(MONDAY.plusDays(3) + "T16:00:00"))
        .andExpect(jsonPath("$.evaluationSessions[0].students").doesNotExist());
    timetable(student, "rooms/" + classroom.getId(), MONDAY).andExpect(jsonPath("$.evaluationSessions", hasSize(0)));
    timetable(student, "rooms/" + lab.getId(), MONDAY.plusWeeks(1))
        .andExpect(jsonPath("$.evaluationSessions", hasSize(0)));
    timetable(staff, t1Path(), MONDAY).andExpect(jsonPath("$.evaluationSessions", hasSize(0)));
  }

  @Test
  @DisplayName("nothing scheduled: an empty week")
  void emptyWeek() throws Exception {
    timetable(staff, "rooms/" + classroom.getId(), MONDAY.minusWeeks(1))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.weekStart").value(MONDAY.minusWeeks(1).toString()))
        .andExpect(jsonPath("$.lessons", hasSize(0)));
  }

  @Test
  @DisplayName("without a week it's this week")
  void thisWeekByDefault() throws Exception {
    LocalDate monday = LocalDate.now().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    mockMvc.perform(get("/timetables/" + t1Path()).session(staff))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.weekStart").value(monday.toString()));
  }

  @Test
  @DisplayName("an edition, a class code it doesn't have or a teacher that doesn't exist is NOT_FOUND")
  void notFound() throws Exception {
    timetable(staff, "subject-editions/-1/class-sections/T1", MONDAY).andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    timetable(staff, "subject-editions/" + edition.getId() + "/class-sections/T9", MONDAY)
        .andExpect(status().isNotFound());
    timetable(staff, "teachers/-1", MONDAY).andExpect(status().isNotFound());
    timetable(student, "rooms/-1", MONDAY).andExpect(status().isNotFound());
  }

  @Test
  @DisplayName("only Staff sees a class section's or a teacher's timetable")
  void studentsOnlySeeRooms() throws Exception {
    timetable(student, t1Path(), MONDAY).andExpect(status().isForbidden());
    timetable(student, "teachers/" + teacherA.getNumber(), MONDAY).andExpect(status().isForbidden());
    MockHttpSession teacher = loginAs("it.timetable.a@studymatch.com");
    timetable(teacher, t1Path(), MONDAY).andExpect(status().isForbidden());
    timetable(teacher, "rooms/" + classroom.getId(), MONDAY).andExpect(status().isOk());
  }

}
