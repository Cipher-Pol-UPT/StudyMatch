package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.hamcrest.Matchers;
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

import com.studymatch.enums.NotificationTarget;
import com.studymatch.enums.NotificationType;
import com.studymatch.enums.StatuteType;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Category;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Degree;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Lesson;
import com.studymatch.models.Notification;
import com.studymatch.models.PersonalityProfile;
import com.studymatch.models.Staff;
import com.studymatch.models.Student;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.repositories.AcademicYearRepository;
import com.studymatch.repositories.CategoryRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.EnrolmentRepository;
import com.studymatch.repositories.LessonRepository;
import com.studymatch.repositories.NotificationRepository;
import com.studymatch.repositories.StaffRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;

// attendance warning (#452): registering attendance warns at 75% once, and the student sees each subject's figure
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AttendanceWarningIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String STAFF = "it.warning.staff@studymatch.com";
  private static final String LESSON = "2026-11-12T09:00";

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
  @Autowired private NotificationRepository notificationRepository;

  private Degree degree;
  private SubjectEdition edition;
  private Student ana;
  private Student rui;

  // ana and rui (with a statute) are in T1 of 2093, the current year, which had three lessons before this one
  @BeforeEach
  void setUp() {
    Staff staff = new Staff("it.warning.staff@example.com", STAFF, "Test Staff", passwordEncoder.encode(PASSWORD));
    staff.setMustChangePassword(false);
    staffRepository.save(staff);
    Teacher teacher = teacherRepository.save(new Teacher("it.warning.teacher@example.com",
        "it.warning.teacher@studymatch.com", "Test Teacher", "hash"));

    degree = degreeRepository.save(new Degree("IT Warning Degree", 3));
    Category category = categoryRepository.save(new Category("IT Warning Category"));
    Subject subject = subjectRepository.save(new Subject("ITWARN1", "IT Warning Subject", 6, category));
    edition = new SubjectEdition(subject, academicYearRepository.save(new AcademicYear(2093)), Set.of(teacher));
    edition.addClassSection("T1");
    edition = subjectEditionRepository.save(edition);
    ClassSection t1 = edition.getClassSection("T1");
    for (int day = 9; day <= 11; day++) {
      lessonRepository.save(new Lesson(t1, LocalDateTime.of(2026, 11, day, 9, 0)));
    }

    ana = saveStudent("it.warning.ana@example.com", "Ana Warning");
    rui = new Student("it.warning.rui@example.com", "Rui Warning", passwordEncoder.encode(PASSWORD), degree, 1);
    rui.assignStatute(StatuteType.WORKING_STUDENT, LocalDate.now().plusMonths(6));
    rui = saveStudent(rui);
    enrolmentRepository.save(new Enrolment(ana, t1));
    enrolmentRepository.save(new Enrolment(rui, t1));
  }

  private Student saveStudent(String personalEmail, String name) {
    return saveStudent(new Student(personalEmail, name, passwordEncoder.encode(PASSWORD), degree, 1));
  }

  private Student saveStudent(Student student) {
    student.setMustChangePassword(false);
    // without the personality test every call but the test itself is refused
    student.setPersonalityProfile(new PersonalityProfile(0.5, 0.5, 0.5, 0.5, 0.5));
    student = studentRepository.save(student);
    student.generateInstitutionalEmail("studymatch.com");
    return studentRepository.save(student);
  }

  private MockHttpSession loginAs(String email) throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  private void bothAbsent() throws Exception {
    mockMvc.perform(put("/subject-editions/" + edition.getId() + "/attendance").with(csrf())
        .session(loginAs(STAFF))
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"classSection\":\"T1\",\"startsAt\":\"" + LESSON + "\",\"absences\":["
            + "{\"studentNumber\":" + ana.getNumber() + ",\"justified\":false},"
            + "{\"studentNumber\":" + rui.getNumber() + ",\"justified\":false}]}"))
        .andExpect(status().isOk());
  }

  private List<Notification> warnings(Student student) {
    return notificationRepository.findByRecipientNumber(student.getNumber(), Pageable.unpaged()).stream()
        .filter(n -> n.getType() == NotificationType.ATTENDANCE_WARNING
            || n.getType() == NotificationType.ATTENDANCE_BELOW_MINIMUM)
        .toList();
  }

  private ResultActions myAttendance(Student student) throws Exception {
    return mockMvc.perform(get("/students/me/attendance").session(loginAs(student.getInstitutionalEmail())));
  }

  @Test
  @DisplayName("Missing the fourth lesson takes Ana to 75% and warns her once, saving it again sends nothing")
  void warnedOnceAtWarningLevel() throws Exception {
    // Act
    bothAbsent();
    bothAbsent();

    // Assert
    List<Notification> warnings = warnings(ana);
    assertEquals(1, warnings.size());
    assertEquals(NotificationType.ATTENDANCE_WARNING, warnings.getFirst().getType());
    assertEquals(NotificationTarget.SUBJECT_EDITION, warnings.getFirst().getTarget());
    assertEquals(edition.getId(), warnings.getFirst().getTargetId());
    assertEquals(Map.of("subject", "IT Warning Subject", "attendance", 75, "minimum", 70),
        warnings.getFirst().getParams());
  }

  @Test
  @DisplayName("Rui has a statute and is never warned (GR7)")
  void statuteIsNotWarned() throws Exception {
    // Act
    bothAbsent();

    // Assert
    assertEquals(0, warnings(rui).size());
  }

  @Test
  @DisplayName("My attendance shows each subject's figure with the minimum and the warning level")
  void myAttendance() throws Exception {
    // Arrange
    bothAbsent();

    // Act + Assert
    myAttendance(ana)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.minimum").value(70))
        .andExpect(jsonPath("$.warning").value(75))
        .andExpect(jsonPath("$.attendanceApplicable").value(true))
        .andExpect(jsonPath("$.subjects.length()").value(1))
        .andExpect(jsonPath("$.subjects[0].subjectEditionId").value(edition.getId()))
        .andExpect(jsonPath("$.subjects[0].subjectCode").value("ITWARN1"))
        .andExpect(jsonPath("$.subjects[0].attendance").value(75.0));
  }

  @Test
  @DisplayName("With a statute the subjects come without figures (GR7)")
  void myAttendanceWithStatute() throws Exception {
    myAttendance(rui)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.attendanceApplicable").value(false))
        .andExpect(jsonPath("$.subjects[0].attendance").value(Matchers.nullValue()));
  }

  @Test
  @DisplayName("Staff can't see a student's own attendance")
  void staffIsRefused() throws Exception {
    mockMvc.perform(get("/students/me/attendance").session(loginAs(STAFF)))
        .andExpect(status().isForbidden());
  }

}
