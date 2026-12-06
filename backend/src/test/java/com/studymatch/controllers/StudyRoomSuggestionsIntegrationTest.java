package com.studymatch.controllers;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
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
import com.studymatch.models.Assignment;
import com.studymatch.models.Category;
import com.studymatch.models.Degree;
import com.studymatch.models.Enrolment;
import com.studymatch.models.EvaluationSession;
import com.studymatch.models.Lesson;
import com.studymatch.models.PersonalityProfile;
import com.studymatch.models.Room;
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
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.StudyRoomRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;
import com.studymatch.repositories.TutorApplicationRepository;
import com.studymatch.repositories.TutorRoleRepository;

// StudyRoom suggestions (#449): the rooms that fit around a student's lessons, evaluation sessions and StudyRooms
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class StudyRoomSuggestionsIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String LINK = "https://meet.google.com/abc-defg-hij";

  @Autowired
  private MockMvc mockMvc;
  @Autowired
  private PasswordEncoder passwordEncoder;
  @Autowired
  private DegreeRepository degreeRepository;
  @Autowired
  private StudentRepository studentRepository;
  @Autowired
  private TeacherRepository teacherRepository;
  @Autowired
  private CategoryRepository categoryRepository;
  @Autowired
  private SubjectRepository subjectRepository;
  @Autowired
  private AcademicYearRepository academicYearRepository;
  @Autowired
  private SubjectEditionRepository subjectEditionRepository;
  @Autowired
  private EnrolmentRepository enrolmentRepository;
  @Autowired
  private TutorApplicationRepository tutorApplicationRepository;
  @Autowired
  private TutorRoleRepository tutorRoleRepository;
  @Autowired
  private StudyRoomRepository studyRoomRepository;
  @Autowired
  private LessonRepository lessonRepository;
  @Autowired
  private AssignmentRepository assignmentRepository;
  @Autowired
  private EvaluationSessionRepository evaluationSessionRepository;
  @Autowired
  private RoomRepository roomRepository;

  private Teacher teacher;
  private Student ana;
  private Student bea;
  private TutorRole mathsRole;
  private StudyRoom duringLesson;
  private StudyRoom duringSession;
  private StudyRoom afterSession;
  private StudyRoom duringExtraLesson;
  private StudyRoom fits;
  private StudyRoom fitsLater;
  private StudyRoom fitsLast;

  // Ana is in Maths T1, with its lessons, an exam session and a room she joined. Bea is in T2, which has no
  // timetable yet. Everything is rolled back after each test
  @BeforeEach
  void setUp() {
    teacher = teacherRepository.save(new Teacher("it.suggest.teacher@example.com",
        "it.suggest.teacher@studymatch.com", "Suggest Teacher", passwordEncoder.encode(PASSWORD)));
    Category category = categoryRepository.save(new Category("IT Suggest Category"));
    Subject maths = subjectRepository.save(new Subject("IT-SUG-MATH", "Suggest Maths", 6, category));
    Subject physics = subjectRepository.save(new Subject("IT-SUG-PHYS", "Suggest Physics", 6, category));
    AcademicYear year = academicYearRepository.save(new AcademicYear(2092));
    SubjectEdition mathsEdition = new SubjectEdition(maths, year, Set.of(teacher));
    mathsEdition.addClassSection("T1");
    mathsEdition.addClassSection("T2");
    mathsEdition = subjectEditionRepository.save(mathsEdition);
    SubjectEdition physicsEdition = new SubjectEdition(physics, year, Set.of(teacher));
    physicsEdition.addClassSection("T1");
    physicsEdition = subjectEditionRepository.save(physicsEdition);

    ana = saveStudent("it.suggest.ana@example.com", "Ana Suggest");
    physics.addDegree(ana.getDegree(), 2, 1);
    bea = saveStudent("it.suggest.bea@example.com", "Bea Suggest");
    Student tutor = saveStudent("it.suggest.tutor@example.com", "Tutor Suggest");
    Student other = saveStudent("it.suggest.other@example.com", "Other Suggest");
    enrolmentRepository.save(new Enrolment(ana, mathsEdition.getClassSection("T1")));
    enrolmentRepository.save(new Enrolment(bea, mathsEdition.getClassSection("T2")));
    enrolmentRepository.save(new Enrolment(other, mathsEdition.getClassSection("T2")));
    mathsRole = saveTutorRole(tutor, maths);
    TutorRole physicsRole = saveTutorRole(tutor, physics);

    // Ana's week: a lesson tomorrow 10-12, an exam 14-16, a lesson Staff added by hand at 18:30 with no end,
    // and the day after a room she joined, 10-12
    Room classroom = roomRepository.save(new Room("IT-SUG-R1", "ITSUG", 0, RoomType.CLASSROOM, 40, "IT-SUG-R1"));
    lessonRepository.save(new Lesson(mathsEdition.getClassSection("T1"), at(1, 10), at(1, 12), classroom, 0));
    lessonRepository.save(new Lesson(mathsEdition.getClassSection("T1"), at(1, 18).plusMinutes(30)));
    Assignment exam = assignmentRepository.save(new Assignment(mathsEdition, "Suggest exam", AssignmentType.EXAM,
        at(1, 0).toLocalDate(), new BigDecimal("0.50"), null));
    evaluationSessionRepository.save(new EvaluationSession(exam, at(1, 14), at(1, 16), classroom, List.of(ana)));
    StudyRoom joined = room(mathsRole, at(2, 10), at(2, 12), 5);
    joined.join(ana);

    // the rooms she could join, the soonest first
    duringLesson = room(mathsRole, at(1, 11), at(1, 13), 5);
    duringSession = room(mathsRole, at(1, 15), at(1, 16), 5);
    afterSession = room(mathsRole, at(1, 16), at(1, 17), 5);
    duringExtraLesson = room(mathsRole, at(1, 18), at(1, 19), 5);
    StudyRoom duringJoined = room(mathsRole, at(2, 11), at(2, 12), 5);
    StudyRoom full = room(mathsRole, at(3, 8), at(3, 9), 2);
    full.join(other);
    full.join(bea);
    StudyRoom cancelled = room(mathsRole, at(3, 9), at(3, 10), 5);
    cancelled.cancel(null);
    studyRoomRepository.save(new StudyRoom(physicsRole, at(3, 10), at(3, 11), 5, "open later subject", LINK, true));
    fits = room(mathsRole, at(3, 14), at(3, 15), 5);
    fitsLater = room(mathsRole, at(4, 14), at(4, 15), 5);
    fitsLast = room(mathsRole, at(5, 14), at(5, 15), 5);
    studyRoomRepository.saveAll(List.of(joined, duringJoined, full, cancelled));
  }

  private Student saveStudent(String personalEmail, String name) {
    Degree degree = degreeRepository.save(new Degree("IT Suggest Degree " + name, 3));
    Student student = new Student(personalEmail, name, passwordEncoder.encode(PASSWORD), degree, 1);
    student.setMustChangePassword(false);
    student.setPersonalityProfile(new PersonalityProfile(0.5, 0.5, 0.5, 0.5, 0.5));
    student = studentRepository.save(student);
    student.generateInstitutionalEmail("studymatch.com");
    return studentRepository.saveAndFlush(student);
  }

  private TutorRole saveTutorRole(Student student, Subject subject) {
    TutorApplication application = tutorApplicationRepository
        .save(new TutorApplication(student, subject, "test motivation"));
    return tutorRoleRepository.save(application.approve(teacher));
  }

  private StudyRoom room(TutorRole role, LocalDateTime startsAt, LocalDateTime endsAt, int capacity) {
    return studyRoomRepository.save(new StudyRoom(role, startsAt, endsAt, capacity, "suggested", LINK));
  }

  private static LocalDateTime at(int daysAhead, int hour) {
    return LocalDateTime.now().plusDays(daysAhead).truncatedTo(ChronoUnit.DAYS).withHour(hour);
  }

  private MockHttpSession login(Student student) throws Exception {
    return login(student.getInstitutionalEmail());
  }

  private MockHttpSession login(String email) throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  private ResultActions suggestions(MockHttpSession session) throws Exception {
    return mockMvc.perform(get("/study-rooms/suggestions").session(session));
  }

  @Test
  @DisplayName("Suggests the three soonest rooms that miss the lessons, the sessions and the rooms already joined")
  void suggestsWhatFits() throws Exception {
    suggestions(login(ana))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[*].id").value(contains(afterSession.getId().intValue(), fits.getId().intValue(),
            fitsLater.getId().intValue())))
        .andExpect(jsonPath("$[0].subjectName").value("Suggest Maths"))
        .andExpect(jsonPath("$[0].tutorName").value("Tutor Suggest"))
        .andExpect(jsonPath("$[0].availablePlaces").value(5))
        // not joined yet, so the link stays private
        .andExpect(jsonPath("$[0].link").value(nullValue()));
  }

  @Test
  @DisplayName("Without a timetable nothing is in the way, so the open rooms come by date")
  void noTimetable() throws Exception {
    suggestions(login(bea))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[*].id").value(contains(duringLesson.getId().intValue(),
            duringSession.getId().intValue(), afterSession.getId().intValue())));
  }

  @Test
  @DisplayName("When nothing fits the list is empty")
  void nothingFits() throws Exception {
    // Arrange: only the rooms that clash with Ana's week stay open, the one over the extra lesson among them
    for (StudyRoom room : List.of(afterSession, fits, fitsLater, fitsLast)) {
      room.cancel(null);
    }
    studyRoomRepository.saveAllAndFlush(List.of(afterSession, fits, fitsLater, fitsLast));

    // Act + Assert
    suggestions(login(ana))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$", hasSize(0)));
  }

  @Test
  @DisplayName("A room that runs past the last day looked at isn't suggested, since its end isn't checked")
  void endsInsideTheWindow() throws Exception {
    // Arrange: Bea has no lessons, so only the window decides once the open Maths rooms are gone. The calendar looks
    // at today and the next 41 days
    List<StudyRoom> open = studyRoomRepository.findAll().stream()
        .filter(room -> room.getTutorRole().getId().equals(mathsRole.getId()) && room.isOpenToJoin()).toList();
    open.forEach(room -> room.cancel(null));
    studyRoomRepository.saveAllAndFlush(open);
    StudyRoom lastEvening = room(mathsRole, at(41, 20), at(41, 21), 5);
    room(mathsRole, at(41, 23), at(42, 1), 5);

    // Act + Assert
    suggestions(login(bea))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[*].id").value(contains(lastEvening.getId().intValue())));
  }

  @Test
  @DisplayName("A student with no subjects gets no suggestions")
  void noSubjects() throws Exception {
    Student nobody = saveStudent("it.suggest.nobody@example.com", "Nobody Suggest");

    suggestions(login(nobody))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$", hasSize(0)));
  }

  @Test
  @DisplayName("Only students get suggestions")
  void onlyStudents() throws Exception {
    teacher.setMustChangePassword(false);
    teacherRepository.saveAndFlush(teacher);

    suggestions(login(teacher.getInstitutionalEmail())).andExpect(status().isForbidden());
    mockMvc.perform(get("/study-rooms/suggestions")).andExpect(status().isUnauthorized());
  }

}
