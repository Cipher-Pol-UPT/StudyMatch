package com.studymatch.controllers;

import static org.hamcrest.Matchers.contains;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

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
import com.studymatch.models.StudyRoom;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.models.TutorApplication;
import com.studymatch.models.TutorRole;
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
import com.studymatch.repositories.StudyRoomRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;
import com.studymatch.repositories.TutorApplicationRepository;
import com.studymatch.repositories.TutorRoleRepository;

// a week starting ten days from now, since a StudyRoom can't be made in the past. Lessons are saved the way
// publishing makes them (#347), with an end and a room
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ViewCalendarIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String LINK = "https://meet.google.com/abc-defg-hij";
  private static final LocalDate FROM = LocalDate.now().plusDays(10);
  private static final LocalDate TO = FROM.plusDays(6);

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
  private LessonRepository lessonRepository;

  @Autowired
  private AssignmentRepository assignmentRepository;

  @Autowired
  private TutorApplicationRepository tutorApplicationRepository;

  @Autowired
  private TutorRoleRepository tutorRoleRepository;

  @Autowired
  private StudyRoomRepository studyRoomRepository;

  @Autowired
  private EvaluationSessionRepository evaluationSessionRepository;

  private SubjectEdition databases;
  private SubjectEdition networks;
  private Lesson anaLesson;
  private Lesson byHand;
  private Assignment exam;
  private Assignment project;
  private StudyRoom joined;
  private StudyRoom hosted;
  private MockHttpSession ana;
  private MockHttpSession teacherA;
  private MockHttpSession teacherC;

  // Databases has T1 (teacher A, Ana) and T2 (teacher B). Networks has T1 (teacher B, Ana) and teacher C with no
  // class. Ana joined a Databases StudyRoom, hosts a Networks one and has a session of the Networks exam. A cancelled
  // StudyRoom, another student's session and everything after the week are left out
  @BeforeEach
  void setUp() throws Exception {
    AcademicYear year = academicYearRepository.save(new AcademicYear(2097));
    Category category = categoryRepository.save(new Category("IT Calendar Category"));
    Degree degree = degreeRepository.save(new Degree("IT Calendar Degree", 3));
    Teacher a = teacher("a", "Calendar Teacher A");
    Teacher b = teacher("b", "Calendar Teacher B");
    Teacher c = teacher("c", "Calendar Teacher C");

    databases = edition(year, subject("ITCAL1", "IT Calendar Databases", category, degree), a, b);
    databases.addClassSection("T2");
    databases.assignTeacher("T1", a);
    databases.assignTeacher("T2", b);
    databases = subjectEditionRepository.save(databases);
    networks = edition(year, subject("ITCAL2", "IT Calendar Networks", category, degree), b, c);
    networks.assignTeacher("T1", b);
    networks = subjectEditionRepository.save(networks);
    ClassSection dbT1 = databases.getClassSection("T1");
    ClassSection dbT2 = databases.getClassSection("T2");
    ClassSection netT1 = networks.getClassSection("T1");

    Room room = roomRepository.save(new Room("IT-CAL-C1", "ITCAL", 0, RoomType.CLASSROOM, 40, "IT-CAL-C1"));
    anaLesson = lesson(dbT1, FROM.atTime(9, 0), room);
    lesson(dbT2, FROM.atTime(11, 0), room);
    lesson(netT1, FROM.plusDays(1).atTime(14, 0), room);
    lesson(dbT1, TO.plusDays(1).atTime(9, 0), room);
    byHand = lessonRepository.save(new Lesson(dbT1, FROM.plusDays(2).atTime(9, 0)));

    project = assignmentRepository.save(new Assignment(databases, "Calendar project", AssignmentType.PROJECT,
        FROM, new BigDecimal("0.40"), null));
    exam = assignmentRepository.save(new Assignment(networks, "Calendar exam", AssignmentType.EXAM, FROM.plusDays(3),
        new BigDecimal("0.60"), null));
    assignmentRepository.save(new Assignment(databases, "Calendar later", AssignmentType.EXAM, TO.plusDays(1),
        new BigDecimal("0.60"), null));

    Student anaStudent = student("ana", "Ana Calendar", degree);
    Student tutor = student("tutor", "Tutor Calendar", degree);
    enrolmentRepository.save(new Enrolment(anaStudent, dbT1));
    enrolmentRepository.save(new Enrolment(anaStudent, netT1));
    evaluationSessionRepository.save(new EvaluationSession(exam, FROM.plusDays(3).atTime(10, 0),
        FROM.plusDays(3).atTime(12, 0), room, List.of(anaStudent)));
    evaluationSessionRepository.save(new EvaluationSession(exam, FROM.plusDays(3).atTime(14, 0),
        FROM.plusDays(3).atTime(16, 0), room, List.of(tutor)));

    joined = new StudyRoom(tutorRole(tutor, databases.getSubject(), a), FROM.plusDays(2).atTime(16, 0),
        FROM.plusDays(2).atTime(18, 0), 3, "joined", LINK);
    joined.join(anaStudent);
    joined = studyRoomRepository.save(joined);
    hosted = studyRoomRepository.save(new StudyRoom(tutorRole(anaStudent, networks.getSubject(), b),
        FROM.plusDays(4).atTime(10, 0), FROM.plusDays(4).atTime(11, 0), 3, "hosted", LINK, true));
    StudyRoom cancelled = new StudyRoom(tutorRole(tutor, networks.getSubject(), b), FROM.plusDays(5).atTime(10, 0),
        FROM.plusDays(5).atTime(11, 0), 3, "cancelled", LINK);
    cancelled.join(anaStudent);
    cancelled.cancel("no longer");
    studyRoomRepository.save(cancelled);

    Staff member = new Staff("it.calendar.staff@example.com", "it.calendar.staff@studymatch.com", "Calendar Staff",
        passwordEncoder.encode(PASSWORD));
    member.setMustChangePassword(false);
    staffRepository.save(member);

    ana = loginAs(anaStudent.getInstitutionalEmail());
    teacherA = loginAs("it.calendar.a@studymatch.com");
    teacherC = loginAs("it.calendar.c@studymatch.com");
  }

  private Teacher teacher(String key, String name) {
    Teacher teacher = new Teacher("it.calendar." + key + "@example.com", "it.calendar." + key + "@studymatch.com",
        name, passwordEncoder.encode(PASSWORD));
    teacher.setMustChangePassword(false);
    return teacherRepository.save(teacher);
  }

  private Student student(String key, String name, Degree degree) {
    Student student = new Student("it.calendar." + key + "@example.com", name, passwordEncoder.encode(PASSWORD),
        degree, 1);
    student.setMustChangePassword(false);
    student.setPersonalityProfile(new PersonalityProfile(0.5, 0.5, 0.5, 0.5, 0.5));
    student = studentRepository.save(student);
    student.generateInstitutionalEmail("studymatch.com");
    return studentRepository.saveAndFlush(student);
  }

  private Subject subject(String code, String name, Category category, Degree degree) {
    Subject subject = new Subject(code, name, 6, category);
    subject.addDegree(degree, 1, 1);
    return subjectRepository.save(subject);
  }

  private static SubjectEdition edition(AcademicYear year, Subject subject, Teacher... teachers) {
    SubjectEdition edition = new SubjectEdition(subject, year, Set.of(teachers));
    edition.addClassSection("T1");
    return edition;
  }

  private Lesson lesson(ClassSection section, LocalDateTime start, Room room) {
    return lessonRepository.save(new Lesson(section, start, start.plusHours(2), room, 0));
  }

  private TutorRole tutorRole(Student student, Subject subject, Teacher approver) {
    TutorApplication application = tutorApplicationRepository
        .save(new TutorApplication(student, subject, "test motivation"));
    return tutorRoleRepository.save(application.approve(approver));
  }

  private MockHttpSession loginAs(String email) throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  private static MockHttpServletRequestBuilder calendar(LocalDate from, LocalDate to) {
    return get("/calendar").param("from", from.toString()).param("to", to.toString());
  }

  @Test
  @DisplayName("a student's week: their classes' lessons, their subjects' assignments, their own evaluation "
      + "sessions and the StudyRooms they joined or host, by day with the all-day ones first")
  void studentWeek() throws Exception {
    mockMvc.perform(calendar(FROM, TO).session(ana))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[*].type").value(contains("ASSIGNMENT", "LESSON", "LESSON", "LESSON", "STUDY_ROOM",
            "ASSIGNMENT", "EVALUATION_SESSION", "STUDY_ROOM")))
        .andExpect(jsonPath("$[0].id").value(project.getId()))
        .andExpect(jsonPath("$[0].title").value("Calendar project"))
        .andExpect(jsonPath("$[0].allDay").value(true))
        .andExpect(jsonPath("$[0].date").value(FROM.toString()))
        .andExpect(jsonPath("$[0].startsAt").value(nullValue()))
        .andExpect(jsonPath("$[0].subjectEditionId").value(databases.getId()))
        .andExpect(jsonPath("$[1].id").value(anaLesson.getId()))
        .andExpect(jsonPath("$[1].allDay").value(false))
        .andExpect(jsonPath("$[1].subjectCode").value("ITCAL1"))
        .andExpect(jsonPath("$[1].classSection").value("T1"))
        .andExpect(jsonPath("$[1].room").value("IT-CAL-C1"))
        .andExpect(jsonPath("$[1].startsAt").value(FROM + "T09:00:00"))
        .andExpect(jsonPath("$[1].endsAt").value(FROM + "T11:00:00"))
        .andExpect(jsonPath("$[2].subjectCode").value("ITCAL2"))
        .andExpect(jsonPath("$[4].id").value(joined.getId()))
        .andExpect(jsonPath("$[4].subjectEditionId").value(nullValue()))
        .andExpect(jsonPath("$[6].id").value(exam.getId()))
        .andExpect(jsonPath("$[6].title").value("Calendar exam"))
        .andExpect(jsonPath("$[6].startsAt").value(FROM.plusDays(3) + "T10:00:00"))
        .andExpect(jsonPath("$[6].endsAt").value(FROM.plusDays(3) + "T12:00:00"))
        .andExpect(jsonPath("$[6].room").value("IT-CAL-C1"))
        .andExpect(jsonPath("$[7].id").value(hosted.getId()));
  }

  @Test
  @DisplayName("a StudyRoom says if it's open and its description, the other events have them null")
  void studyRoomOpenAndDescription() throws Exception {
    mockMvc.perform(calendar(FROM, TO).session(ana))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[4].id").value(joined.getId()))
        .andExpect(jsonPath("$[4].open").value(false))
        .andExpect(jsonPath("$[4].description").value("joined"))
        .andExpect(jsonPath("$[7].id").value(hosted.getId()))
        .andExpect(jsonPath("$[7].open").value(true))
        .andExpect(jsonPath("$[7].description").value("hosted"))
        .andExpect(jsonPath("$[0].open").value(nullValue()))
        .andExpect(jsonPath("$[1].open").value(nullValue()))
        .andExpect(jsonPath("$[6].open").value(nullValue()))
        .andExpect(jsonPath("$[6].description").value(nullValue()));
  }

  @Test
  @DisplayName("a lesson Staff made by hand for attendance shows too, with no end or room")
  void lessonMadeByHand() throws Exception {
    mockMvc.perform(calendar(FROM.plusDays(2), FROM.plusDays(2)).param("type", "LESSON").session(ana))
        .andExpect(jsonPath("$", hasSize(1)))
        .andExpect(jsonPath("$[0].id").value(byHand.getId()))
        .andExpect(jsonPath("$[0].startsAt").value(FROM.plusDays(2) + "T09:00:00"))
        .andExpect(jsonPath("$[0].endsAt").value(nullValue()))
        .andExpect(jsonPath("$[0].room").value(nullValue()));
  }

  @Test
  @DisplayName("a teacher's week: the lessons of the classes they teach and their editions' assignments")
  void teacherWeek() throws Exception {
    mockMvc.perform(calendar(FROM, TO).session(teacherA))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[*].type").value(contains("ASSIGNMENT", "LESSON", "LESSON")))
        .andExpect(jsonPath("$[1].id").value(anaLesson.getId()))
        .andExpect(jsonPath("$[2].id").value(byHand.getId()));
  }

  @Test
  @DisplayName("a teacher of an edition with no class in it still gets its assignments and every session of them")
  void teacherWithoutAClass() throws Exception {
    mockMvc.perform(calendar(FROM, TO).session(teacherC))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[*].type").value(contains("ASSIGNMENT", "EVALUATION_SESSION", "EVALUATION_SESSION")))
        .andExpect(jsonPath("$[*].id").value(everyItem(is(exam.getId().intValue()))));
  }

  @Test
  @DisplayName("filters by type, and by subject with that subject's StudyRooms")
  void filters() throws Exception {
    mockMvc.perform(calendar(FROM, TO).param("type", "LESSON", "STUDY_ROOM").session(ana))
        .andExpect(jsonPath("$[*].type").value(contains("LESSON", "LESSON", "LESSON", "STUDY_ROOM", "STUDY_ROOM")));
    mockMvc.perform(calendar(FROM, TO).param("subjectEditionId", databases.getId().toString()).session(ana))
        .andExpect(jsonPath("$[*].type").value(contains("ASSIGNMENT", "LESSON", "LESSON", "STUDY_ROOM")))
        .andExpect(jsonPath("$[3].id").value(joined.getId()));
  }

  @Test
  @DisplayName("nothing in the period: an empty list")
  void emptyPeriod() throws Exception {
    mockMvc.perform(calendar(FROM.minusDays(9), FROM.minusDays(3)).session(ana))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$", hasSize(0)));
  }

  @Test
  @DisplayName("a period that ends before it starts, or longer than 42 days, is CALENDAR_PERIOD_INVALID")
  void invalidPeriod() throws Exception {
    mockMvc.perform(calendar(FROM, FROM.minusDays(1)).session(ana))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("CALENDAR_PERIOD_INVALID"))
        .andExpect(jsonPath("$.params.max").value(42));
    mockMvc.perform(calendar(FROM, FROM.plusDays(42)).session(ana))
        .andExpect(jsonPath("$.code").value("CALENDAR_PERIOD_INVALID"));
    mockMvc.perform(calendar(FROM, FROM.plusDays(41)).session(ana))
        .andExpect(status().isOk());
  }

  @Test
  @DisplayName("an edition that doesn't exist is NOT_FOUND, and Staff has no calendar")
  void notFoundAndStaff() throws Exception {
    mockMvc.perform(calendar(FROM, TO).param("subjectEditionId", "-1").session(ana))
        .andExpect(status().isNotFound());
    mockMvc.perform(calendar(FROM, TO).session(loginAs("it.calendar.staff@studymatch.com")))
        .andExpect(status().isForbidden());
  }

}
