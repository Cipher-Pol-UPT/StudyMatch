package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDate;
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
import com.studymatch.models.Grade;
import com.studymatch.models.Group;
import com.studymatch.models.GroupingRule;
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
import com.studymatch.repositories.GradeRepository;
import com.studymatch.repositories.GroupRepository;
import com.studymatch.repositories.RoomRepository;
import com.studymatch.repositories.StaffRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;

import jakarta.persistence.EntityManager;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class EditAssignmentIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String TEACHER = "it.editassign.teacher@studymatch.com";
  private static final String OTHER_TEACHER = "it.editassign.other@studymatch.com";

  @Autowired private MockMvc mockMvc;
  @Autowired private PasswordEncoder passwordEncoder;
  @Autowired private EntityManager entityManager;
  @Autowired private StaffRepository staffRepository;
  @Autowired private TeacherRepository teacherRepository;
  @Autowired private DegreeRepository degreeRepository;
  @Autowired private CategoryRepository categoryRepository;
  @Autowired private SubjectRepository subjectRepository;
  @Autowired private AcademicYearRepository academicYearRepository;
  @Autowired private SubjectEditionRepository subjectEditionRepository;
  @Autowired private StudentRepository studentRepository;
  @Autowired private EnrolmentRepository enrolmentRepository;
  @Autowired private AssignmentRepository assignmentRepository;
  @Autowired private GradeRepository gradeRepository;
  @Autowired private GroupRepository groupRepository;
  @Autowired private RoomRepository roomRepository;
  @Autowired private EvaluationSessionRepository evaluationSessionRepository;

  private SubjectEdition edition;
  private Student ana;
  private Student rui;
  private Enrolment anaEnrolment;
  // 30% exam the tests change, next to a 60% one
  private Assignment exam;
  private Assignment otherExam;

  @BeforeEach
  void setUp() {
    staffRepository.save(withoutPasswordChange(new Staff("it.editassign.staff@example.com",
        "it.editassign.staff@studymatch.com", "Test Staff", passwordEncoder.encode(PASSWORD))));
    Teacher teacher = teacherRepository.save(withoutPasswordChange(new Teacher("it.editassign.teacher@example.com",
        TEACHER, "Test Teacher", passwordEncoder.encode(PASSWORD))));
    teacherRepository.save(withoutPasswordChange(new Teacher("it.editassign.other@example.com",
        OTHER_TEACHER, "Other Teacher", passwordEncoder.encode(PASSWORD))));

    Degree degree = degreeRepository.save(new Degree("IT EditAssign Degree", 3));
    Category category = categoryRepository.save(new Category("IT EditAssign Category"));
    Subject subject = subjectRepository.save(new Subject("ITEDITASSIGN1", "IT EditAssign Subject", 6, category));
    AcademicYear year = academicYearRepository.save(new AcademicYear(2094));

    edition = new SubjectEdition(subject, year, Set.of(teacher));
    edition.addClassSection("T1");
    edition = subjectEditionRepository.save(edition);

    ana = studentRepository.save(new Student("it.editassign.ana@example.com", "Ana Edit", "hash", degree, 1));
    rui = studentRepository.save(new Student("it.editassign.rui@example.com", "Rui Edit", "hash", degree, 1));
    anaEnrolment = enrolmentRepository.save(new Enrolment(ana, edition.getClassSections().iterator().next()));
    enrolmentRepository.save(new Enrolment(rui, edition.getClassSections().iterator().next()));

    exam = assignmentRepository.save(new Assignment(edition, "Exam", AssignmentType.EXAM,
        LocalDate.of(2095, 1, 15), new BigDecimal("0.30"), null));
    otherExam = assignmentRepository.save(new Assignment(edition, "Final exam", AssignmentType.EXAM,
        LocalDate.of(2095, 1, 30), new BigDecimal("0.60"), null));
  }

  private static <T extends com.studymatch.models.User> T withoutPasswordChange(T user) {
    user.setMustChangePassword(false);
    return user;
  }

  private MockHttpSession loginAs(String email) throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  private ResultActions update(String email, Long assignmentId, String body) throws Exception {
    return mockMvc.perform(put("/subject-editions/" + edition.getId() + "/assignments/" + assignmentId).with(csrf())
        .session(loginAs(email))
        .contentType(MediaType.APPLICATION_JSON)
        .content(body));
  }

  private ResultActions update(String body) throws Exception {
    return update(TEACHER, exam.getId(), body);
  }

  private ResultActions remove(String email, Long assignmentId) throws Exception {
    return mockMvc.perform(delete("/subject-editions/" + edition.getId() + "/assignments/" + assignmentId)
        .with(csrf())
        .session(loginAs(email)));
  }

  private static String individual(String name, String type, int weight) {
    return """
        {"name":"%s","type":"%s","date":"2095-02-10","weight":%d}
        """.formatted(name, type, weight);
  }

  private String project(int weight) {
    return """
        {"name":"Project","type":"PROJECT","date":"2095-02-10","weight":%d,
         "grouping":{"minSize":2,"optimalSize":3,"maxSize":4,"sameClass":false,
                     "separations":[{"firstStudent":%d,"secondStudent":%d}]}}
        """.formatted(weight, ana.getNumber(), rui.getNumber());
  }

  // what the database has now, not what the session still holds
  private Assignment reloaded(Assignment assignment) {
    entityManager.flush();
    entityManager.clear();
    return assignmentRepository.findById(assignment.getId()).orElse(null);
  }

  // editing

  @Test
  @DisplayName("The edition's teacher changes the name, type, date and weight: 200 with the new values, saved")
  void teacherEditsAssignment() throws Exception {
    // Act
    update(individual("Midterm", "PRACTICAL_EXAM", 40))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.id").value(exam.getId()))
        .andExpect(jsonPath("$.name").value("Midterm"))
        .andExpect(jsonPath("$.type").value("PRACTICAL_EXAM"))
        .andExpect(jsonPath("$.date").value("2095-02-10"))
        .andExpect(jsonPath("$.weight").value(40));

    // Assert
    Assignment saved = reloaded(exam);
    assertEquals("Midterm", saved.getName());
    assertEquals(new BigDecimal("0.40"), saved.getWeight());
  }

  @Test
  @DisplayName("An exam becomes a group project with its separation, and back to individual work without it")
  void groupingIsReplaced() throws Exception {
    // Act + Assert
    update(project(30))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.grouping.minSize").value(2))
        .andExpect(jsonPath("$.grouping.separations[0].firstStudent").value(ana.getNumber()));
    assertEquals(1, reloaded(exam).getGroupingRule().getSeparations().size());

    update(individual("Exam", "EXAM", 30))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.grouping").doesNotExist());
    assertNull(reloaded(exam).getGroupingRule());
  }

  @Test
  @DisplayName("Keeping its own name in another case and its own weight isn't a clash with itself")
  void ownNameAndWeightDontCount() throws Exception {
    update(individual("  EXAM ", "EXAM", 30))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.name").value("EXAM"));
  }

  @Test
  @DisplayName("60% taken by the others: 41% is 409 with the 40% left, 40% fits exactly (boundary)")
  void weightLeavesItselfOut() throws Exception {
    update(individual("Exam", "EXAM", 41))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ASSIGNMENT_WEIGHT_EXCEEDED"))
        .andExpect(jsonPath("$.params.remaining").value(40));
    update(individual("Exam", "EXAM", 40)).andExpect(status().isOk());
  }

  @Test
  @DisplayName("Another assignment's name is 409 ASSIGNMENT_ALREADY_EXISTS and nothing changes")
  void otherNameIsRefused() throws Exception {
    update(individual("final EXAM", "EXAM", 30))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ASSIGNMENT_ALREADY_EXISTS"));
    assertEquals("Exam", reloaded(exam).getName());
  }

  @Test
  @DisplayName("Group work on an exam is 400 GROUP_WORK_NOT_ALLOWED_FOR_EXAMS and nothing changes")
  void examCannotBecomeGroupWork() throws Exception {
    update(project(30).replace("\"PROJECT\"", "\"EXAM\""))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("GROUP_WORK_NOT_ALLOWED_FOR_EXAMS"));
    assertNull(reloaded(exam).getGroupingRule());
  }

  @Test
  @DisplayName("A blank name is a field error, like adding it")
  void invalidFieldsAreFieldErrors() throws Exception {
    update(individual(" ", "EXAM", 30))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.fieldErrors[0].field").value("name"));
  }

  // too late to change

  @Test
  @DisplayName("Once a student is graded, changing or deleting it is 409 ASSIGNMENT_IN_USE")
  void gradedIsInUse() throws Exception {
    // Arrange
    gradeRepository.save(new Grade(anaEnrolment, exam, 14));

    // Act + Assert
    update(individual("Midterm", "EXAM", 30))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ASSIGNMENT_IN_USE"));
    remove(TEACHER, exam.getId())
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ASSIGNMENT_IN_USE"));
    assertEquals("Exam", reloaded(exam).getName());
  }

  @Test
  @DisplayName("Once it has groups, changing or deleting it is 409 ASSIGNMENT_IN_USE")
  void groupedIsInUse() throws Exception {
    // Arrange
    Assignment project = assignmentRepository.save(new Assignment(edition, "Project", AssignmentType.PROJECT,
        LocalDate.of(2095, 3, 1), new BigDecimal("0.10"), new GroupingRule(2, 2, 3, false)));
    groupRepository.save(new Group(project, 1));

    // Act + Assert
    update(TEACHER, project.getId(), individual("Project", "PROJECT", 10))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ASSIGNMENT_IN_USE"));
    remove(TEACHER, project.getId())
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ASSIGNMENT_IN_USE"));
  }

  @Test
  @DisplayName("Once it has an evaluation session, changing or deleting it is 409 ASSIGNMENT_IN_USE")
  void scheduledIsInUse() throws Exception {
    // Arrange
    Room room = roomRepository.save(new Room("ITEDIT-1", "A", 0, RoomType.CLASSROOM, 30, "it-edit"));
    evaluationSessionRepository.save(new EvaluationSession(exam, LocalDate.of(2095, 1, 15).atTime(9, 0),
        LocalDate.of(2095, 1, 15).atTime(11, 0), room, List.of(ana)));

    // Act + Assert
    update(individual("Midterm", "EXAM", 30))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ASSIGNMENT_IN_USE"));
    remove(TEACHER, exam.getId())
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ASSIGNMENT_IN_USE"));
  }

  @Test
  @DisplayName("The grade sheet marks graded, grouped and scheduled assignments inUse, and only those")
  void sheetSaysWhichAreInUse() throws Exception {
    // Arrange - the exam is graded, the final exam scheduled, the project grouped, the quiz untouched
    gradeRepository.save(new Grade(anaEnrolment, exam, 14));
    Room room = roomRepository.save(new Room("ITEDIT-2", "A", 0, RoomType.CLASSROOM, 30, "it-edit"));
    evaluationSessionRepository.save(new EvaluationSession(otherExam, LocalDate.of(2095, 1, 30).atTime(9, 0),
        LocalDate.of(2095, 1, 30).atTime(11, 0), room, List.of(ana)));
    Assignment project = assignmentRepository.save(new Assignment(edition, "Project", AssignmentType.PROJECT,
        LocalDate.of(2095, 3, 1), new BigDecimal("0.05"), new GroupingRule(2, 2, 3, false)));
    groupRepository.save(new Group(project, 1));
    assignmentRepository.save(new Assignment(edition, "Quiz", AssignmentType.PRACTICAL_EXAM,
        LocalDate.of(2095, 3, 5), new BigDecimal("0.05"), null));

    // Act + Assert
    mockMvc.perform(get("/subject-editions/" + edition.getId() + "/grades").session(loginAs(TEACHER)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.assignments[?(@.name == 'Exam')].inUse").value(true))
        .andExpect(jsonPath("$.assignments[?(@.name == 'Final exam')].inUse").value(true))
        .andExpect(jsonPath("$.assignments[?(@.name == 'Project')].inUse").value(true))
        .andExpect(jsonPath("$.assignments[?(@.name == 'Quiz')].inUse").value(false));
  }

  // deleting

  @Test
  @DisplayName("The edition's teacher deletes a group project: 204, gone with its grouping, the other one stays")
  void teacherDeletesAssignment() throws Exception {
    // Arrange
    update(project(30)).andExpect(status().isOk());

    // Act
    remove(TEACHER, exam.getId()).andExpect(status().isNoContent());

    // Assert
    assertNull(reloaded(exam));
    assertTrue(assignmentRepository.findById(otherExam.getId()).isPresent());
  }

  // who can

  @Test
  @DisplayName("A teacher who doesn't teach the edition gets 403 on both, and nothing changes")
  void otherTeacherDenied() throws Exception {
    update(OTHER_TEACHER, exam.getId(), individual("Midterm", "EXAM", 30))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
    remove(OTHER_TEACHER, exam.getId())
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
    assertEquals("Exam", reloaded(exam).getName());
  }

  @Test
  @DisplayName("Staff can't change or delete assignments")
  void staffDenied() throws Exception {
    update("it.editassign.staff@studymatch.com", exam.getId(), individual("Midterm", "EXAM", 30))
        .andExpect(status().isForbidden());
    remove("it.editassign.staff@studymatch.com", exam.getId()).andExpect(status().isForbidden());
  }

  @Test
  @DisplayName("An assignment that doesn't exist is 404 on both")
  void unknownAssignment() throws Exception {
    update(TEACHER, 99999999L, individual("Midterm", "EXAM", 30))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    remove(TEACHER, 99999999L)
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("NOT_FOUND"));
  }

}
