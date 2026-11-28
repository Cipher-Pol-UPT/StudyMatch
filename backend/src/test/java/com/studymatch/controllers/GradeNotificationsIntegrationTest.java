package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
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

import com.studymatch.enums.AssignmentType;
import com.studymatch.enums.NotificationTarget;
import com.studymatch.enums.NotificationType;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Assignment;
import com.studymatch.models.Category;
import com.studymatch.models.Degree;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Notification;
import com.studymatch.models.Student;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.repositories.AcademicYearRepository;
import com.studymatch.repositories.AssignmentRepository;
import com.studymatch.repositories.CategoryRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.EnrolmentRepository;
import com.studymatch.repositories.NotificationRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class GradeNotificationsIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String TEACHER = "it.gradenotif.teacher@studymatch.com";

  @Autowired private MockMvc mockMvc;
  @Autowired private PasswordEncoder passwordEncoder;
  @Autowired private TeacherRepository teacherRepository;
  @Autowired private DegreeRepository degreeRepository;
  @Autowired private CategoryRepository categoryRepository;
  @Autowired private SubjectRepository subjectRepository;
  @Autowired private AcademicYearRepository academicYearRepository;
  @Autowired private SubjectEditionRepository subjectEditionRepository;
  @Autowired private StudentRepository studentRepository;
  @Autowired private EnrolmentRepository enrolmentRepository;
  @Autowired private AssignmentRepository assignmentRepository;
  @Autowired private NotificationRepository notificationRepository;

  private SubjectEdition edition;
  private Assignment project;
  private Assignment exam;
  private Student ana;
  private Student rui;
  private MockHttpSession teacher;

  // project 40% + exam 60%, ana and rui in it
  @BeforeEach
  void setUp() throws Exception {
    Teacher saved = new Teacher("it.gradenotif.teacher@example.com", TEACHER, "Test Teacher",
        passwordEncoder.encode(PASSWORD));
    saved.setMustChangePassword(false);
    saved = teacherRepository.save(saved);

    Degree degree = degreeRepository.save(new Degree("IT Grade Notif Degree", 3));
    Category category = categoryRepository.save(new Category("IT Grade Notif Category"));
    Subject subject = subjectRepository.save(new Subject("ITGRNOT1", "IT Networks", 6, category));
    edition = new SubjectEdition(subject, academicYearRepository.save(new AcademicYear(2088)), Set.of(saved));
    edition.addClassSection("T1");
    edition = subjectEditionRepository.save(edition);

    project = assignment("Project", AssignmentType.PROJECT, LocalDate.of(2088, 12, 1), "0.40");
    exam = assignment("Exam", AssignmentType.EXAM, LocalDate.of(2089, 1, 15), "0.60");

    ana = studentRepository.save(new Student("it.gradenotif.ana@example.com", "Ana Notif", "hash", degree, 1));
    rui = studentRepository.save(new Student("it.gradenotif.rui@example.com", "Rui Notif", "hash", degree, 1));
    enrolmentRepository.save(new Enrolment(ana, edition.getClassSections().iterator().next()));
    enrolmentRepository.save(new Enrolment(rui, edition.getClassSections().iterator().next()));

    teacher = loginAs(TEACHER);
  }

  private Assignment assignment(String name, AssignmentType type, LocalDate date, String weight) {
    return assignmentRepository.save(new Assignment(edition, name, type, date, new BigDecimal(weight), null));
  }

  private MockHttpSession loginAs(String email) throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  private void grade(Assignment assignment, Student student, String value) throws Exception {
    mockMvc.perform(put("/subject-editions/" + edition.getId() + "/assignments/" + assignment.getId()
        + "/grades/" + student.getNumber()).with(csrf())
        .session(teacher)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"value\":" + value + "}"))
        .andExpect(status().isOk());
  }

  private List<Notification> notificationsOf(Student student) {
    return notificationRepository.findByRecipientNumber(student.getNumber(), Pageable.unpaged()).getContent();
  }

  private List<Notification> notificationsOf(Student student, NotificationType type) {
    return notificationsOf(student).stream().filter(notification -> notification.getType() == type).toList();
  }

  @Test
  @DisplayName("A first grade tells only that student, opening the subject")
  void firstGrade() throws Exception {
    // Act
    grade(project, ana, "14");

    // Assert
    List<Notification> notifications = notificationsOf(ana);
    assertEquals(1, notifications.size());
    Notification notification = notifications.getFirst();
    assertEquals(NotificationType.GRADE_GIVEN, notification.getType());
    assertEquals(NotificationTarget.SUBJECT_EDITION, notification.getTarget());
    assertEquals(edition.getId(), notification.getTargetId());
    assertEquals(Map.of("assignment", "Project", "subject", "IT Networks"), notification.getParams());
    assertTrue(notificationsOf(rui).isEmpty());
  }

  @Test
  @DisplayName("Changing a grade tells the student again")
  void changedGrade() throws Exception {
    // Arrange
    grade(project, ana, "14");

    // Act
    grade(project, ana, "16");

    // Assert
    assertEquals(1, notificationsOf(ana, NotificationType.GRADE_GIVEN).size());
    assertEquals(1, notificationsOf(ana, NotificationType.GRADE_CHANGED).size());
  }

  @Test
  @DisplayName("Saving the same grade again tells nobody (boundary)")
  void sameGrade() throws Exception {
    // Arrange
    grade(project, ana, "14");

    // Act
    grade(project, ana, "14.0");

    // Assert
    assertEquals(1, notificationsOf(ana).size());
  }

  @Test
  @DisplayName("The grade that completes the final grade also tells the final grade")
  void finalGradeSet() throws Exception {
    // Arrange
    grade(project, ana, "14");
    assertTrue(notificationsOf(ana, NotificationType.FINAL_GRADE_SET).isEmpty());

    // Act - 0.4 x 14 + 0.6 x 16 = 15.2
    grade(exam, ana, "16");

    // Assert
    List<Notification> finals = notificationsOf(ana, NotificationType.FINAL_GRADE_SET);
    assertEquals(1, finals.size());
    assertEquals(Map.of("subject", "IT Networks", "finalGrade", 15), finals.getFirst().getParams());
    assertEquals(edition.getId(), finals.getFirst().getTargetId());
  }

  @Test
  @DisplayName("A change that moves the final grade tells it again")
  void finalGradeChanged() throws Exception {
    // Arrange
    grade(project, ana, "14");
    grade(exam, ana, "16");

    // Act - 0.4 x 14 + 0.6 x 17 = 15.8
    grade(exam, ana, "17");

    // Assert
    List<Notification> finals = notificationsOf(ana, NotificationType.FINAL_GRADE_SET);
    assertEquals(2, finals.size());
    assertTrue(finals.stream().anyMatch(notification -> notification.getParams().get("finalGrade").equals(16)));
  }

  @Test
  @DisplayName("A change that keeps the same final grade only tells the grade (boundary)")
  void finalGradeUnchanged() throws Exception {
    // Arrange
    grade(project, ana, "14");
    grade(exam, ana, "16");

    // Act - 0.4 x 14 + 0.6 x 15.9 = 15.14, still 15
    grade(exam, ana, "15.9");

    // Assert
    assertEquals(1, notificationsOf(ana, NotificationType.GRADE_CHANGED).size());
    assertEquals(1, notificationsOf(ana, NotificationType.FINAL_GRADE_SET).size());
  }

}
