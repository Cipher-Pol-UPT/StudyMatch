package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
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
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Assignment;
import com.studymatch.models.Category;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Degree;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Grade;
import com.studymatch.models.PersonalityProfile;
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
import com.studymatch.repositories.GradeRepository;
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
class MyGradesIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String TEACHER = "it.mygrades.teacher@studymatch.com";
  private static final String STAFF = "it.mygrades.staff@studymatch.com";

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
  @Autowired private AssignmentRepository assignmentRepository;
  @Autowired private GradeRepository gradeRepository;
  @Autowired private EntityManager entityManager;

  private Teacher teacher;
  private Degree degree;
  private Category maths;
  private Category science;
  private SubjectEdition networks;
  private SubjectEdition databases;
  private Student ana;
  private Student rui;
  private Student eva;

  // 2087: ana passed Algebra (6 ECTS, 15) and failed Physics (3 ECTS, 9), so her average is 13.
  // 2088: Networks is project 40% + exam 60%, ana has 14 on the project and rui 8; Databases only adds up to 50%.
  // eva has nothing
  @BeforeEach
  void setUp() {
    Staff staff = new Staff("it.mygrades.staff@example.com", STAFF, "Test Staff", passwordEncoder.encode(PASSWORD));
    staff.setMustChangePassword(false);
    staffRepository.save(staff);
    teacher = new Teacher("it.mygrades.teacher@example.com", TEACHER, "Test Teacher",
        passwordEncoder.encode(PASSWORD));
    teacher.setMustChangePassword(false);
    teacher = teacherRepository.save(teacher);

    degree = degreeRepository.save(new Degree("IT My Grades Degree", 3));
    maths = categoryRepository.save(new Category("IT My Grades A"));
    science = categoryRepository.save(new Category("IT My Grades B"));
    AcademicYear older = academicYearRepository.save(new AcademicYear(2087));
    AcademicYear newer = academicYearRepository.save(new AcademicYear(2088));
    SubjectEdition algebra = edition(subject("ITMYGR1", "IT Algebra", 6, maths), older);
    SubjectEdition physics = edition(subject("ITMYGR2", "IT Physics", 3, science), older);
    networks = edition(subject("ITMYGR3", "IT Networks", 5, science), newer);
    databases = edition(subject("ITMYGR4", "IT Databases", 6, maths), newer);

    Assignment algebraExam = assignment(algebra, "Exam", AssignmentType.EXAM, LocalDate.of(2088, 1, 20), "1.00");
    assignment(physics, "Exam", AssignmentType.EXAM, LocalDate.of(2088, 1, 22), "1.00");
    Assignment project = assignment(networks, "Project", AssignmentType.PROJECT, LocalDate.of(2088, 12, 1), "0.40");
    assignment(networks, "Exam", AssignmentType.EXAM, LocalDate.of(2089, 1, 15), "0.60");
    assignment(databases, "Test", AssignmentType.EXAM, LocalDate.of(2088, 11, 10), "0.50");

    ana = saveStudent("it.mygrades.ana@example.com", "Ana My Grades");
    rui = saveStudent("it.mygrades.rui@example.com", "Rui My Grades");
    eva = saveStudent("it.mygrades.eva@example.com", "Eva My Grades");

    Enrolment anaAlgebra = finished(new Enrolment(ana, section(algebra)), 15);
    gradeRepository.save(new Grade(anaAlgebra, algebraExam, 15));
    finished(new Enrolment(ana, section(physics)), 9);
    Enrolment anaNetworks = enrolmentRepository.save(new Enrolment(ana, section(networks)));
    gradeRepository.save(new Grade(anaNetworks, project, 14));
    enrolmentRepository.save(new Enrolment(ana, section(databases)));
    Enrolment ruiNetworks = enrolmentRepository.save(new Enrolment(rui, section(networks)));
    gradeRepository.save(new Grade(ruiNetworks, project, 8));
  }

  private Subject subject(String code, String name, int ects, Category category) {
    return subjectRepository.save(new Subject(code, name, ects, category));
  }

  private SubjectEdition edition(Subject subject, AcademicYear year) {
    SubjectEdition edition = new SubjectEdition(subject, year, Set.of(teacher));
    edition.addClassSection("T1");
    return subjectEditionRepository.save(edition);
  }

  private Assignment assignment(SubjectEdition edition, String name, AssignmentType type, LocalDate date,
      String weight) {
    return assignmentRepository.save(new Assignment(edition, name, type, date, new BigDecimal(weight), null));
  }

  private Enrolment finished(Enrolment enrolment, int finalGrade) {
    enrolment.setFinalGrade(finalGrade);
    return enrolmentRepository.save(enrolment);
  }

  private static ClassSection section(SubjectEdition edition) {
    return edition.getClassSections().iterator().next();
  }

  private Student saveStudent(String personalEmail, String name) {
    Student student = new Student(personalEmail, name, passwordEncoder.encode(PASSWORD), degree, 1);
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

  private ResultActions as(Student student, String url) throws Exception {
    return mockMvc.perform(get(url).session(loginAs(student.getInstitutionalEmail())));
  }

  @Test
  @DisplayName("My grades has every edition the student was in, newest year first, then by subject name")
  void everyEditionNewestFirst() throws Exception {
    // Act + Assert
    as(ana, "/students/me/grades")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(4))
        .andExpect(jsonPath("$[0].subject.subjectName").value("IT Databases"))
        .andExpect(jsonPath("$[1].subject.subjectName").value("IT Networks"))
        .andExpect(jsonPath("$[2].subject.subjectName").value("IT Algebra"))
        .andExpect(jsonPath("$[3].subject.subjectName").value("IT Physics"));
  }

  @Test
  @DisplayName("Each assignment comes in date order with its type, date, weight and the grade, null if not graded")
  void assignmentsWithGrades() throws Exception {
    // Act + Assert
    as(ana, "/students/me/grades")
        .andExpect(jsonPath("$[1].assignments.length()").value(2))
        .andExpect(jsonPath("$[1].assignments[0].name").value("Project"))
        .andExpect(jsonPath("$[1].assignments[0].type").value("PROJECT"))
        .andExpect(jsonPath("$[1].assignments[0].date").value("2088-12-01"))
        .andExpect(jsonPath("$[1].assignments[0].weight").value(40))
        .andExpect(jsonPath("$[1].assignments[0].grade").value(14.0))
        .andExpect(jsonPath("$[1].assignments[1].name").value("Exam"))
        .andExpect(jsonPath("$[1].assignments[1].grade").doesNotExist())
        .andExpect(jsonPath("$[1].weightsComplete").value(true))
        .andExpect(jsonPath("$[1].subject.status").value("IN_PROGRESS"))
        .andExpect(jsonPath("$[1].subject.finalGrade").doesNotExist());
  }

  @Test
  @DisplayName("Weights under 100% come back with weightsComplete false (boundary)")
  void weightsIncomplete() throws Exception {
    // Act + Assert
    as(ana, "/students/me/grades")
        .andExpect(jsonPath("$[0].subject.subjectName").value("IT Databases"))
        .andExpect(jsonPath("$[0].weightsComplete").value(false))
        .andExpect(jsonPath("$[0].assignments[0].grade").doesNotExist());
  }

  @Test
  @DisplayName("A finished edition shows its final grade and status next to the grades")
  void finishedEdition() throws Exception {
    // Act + Assert
    as(ana, "/students/me/grades")
        .andExpect(jsonPath("$[2].subject.status").value("PASSED"))
        .andExpect(jsonPath("$[2].subject.finalGrade").value(15))
        .andExpect(jsonPath("$[2].assignments[0].grade").value(15.0))
        .andExpect(jsonPath("$[3].subject.status").value("FAILED"))
        .andExpect(jsonPath("$[3].subject.finalGrade").value(9));
  }

  @Test
  @DisplayName("A classmate in the same edition sees only their own grade")
  void onlyYourOwn() throws Exception {
    // Act + Assert
    as(rui, "/students/me/grades")
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].subject.subjectEditionId").value(networks.getId()))
        .andExpect(jsonPath("$[0].assignments[0].grade").value(8.0));
  }

  // how many statements my grades takes, read fresh from the database. statistics are off by default, so they're
  // switched on just for this
  private long statementsForMyGrades(MockHttpSession session) throws Exception {
    entityManager.flush();
    entityManager.clear();
    Statistics statistics = entityManager.getEntityManagerFactory().unwrap(SessionFactory.class).getStatistics();
    statistics.setStatisticsEnabled(true);
    try {
      statistics.clear();
      mockMvc.perform(get("/students/me/grades").session(session)).andExpect(status().isOk());
      return statistics.getPrepareStatementCount();
    } finally {
      statistics.setStatisticsEnabled(false);
    }
  }

  @Test
  @DisplayName("More subjects don't mean more queries for my grades")
  void queriesDontGrowWithTheSubjects() throws Exception {
    // Arrange - measured with rui's one edition, then three more, each with a graded assignment
    MockHttpSession session = loginAs(rui.getInstitutionalEmail());
    long before = statementsForMyGrades(session);
    AcademicYear later = academicYearRepository.save(new AcademicYear(2086));
    for (int i = 0; i < 3; i++) {
      SubjectEdition edition = edition(subject("ITMYGRX" + i, "IT More " + i, 5, maths), later);
      Assignment exam = assignment(edition, "Exam", AssignmentType.EXAM, LocalDate.of(2087, 1, 10), "1.00");
      Enrolment enrolment = enrolmentRepository.save(new Enrolment(rui, section(edition)));
      gradeRepository.save(new Grade(enrolment, exam, 12));
    }

    // Act
    long after = statementsForMyGrades(session);

    // Assert
    assertTrue(before > 0);
    assertEquals(before, after);
  }

  @Test
  @DisplayName("One subject's grades are that edition's entry of my grades")
  void oneSubject() throws Exception {
    // Act + Assert
    as(ana, "/students/me/subjects/" + networks.getId() + "/grades")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.subject.subjectEditionId").value(networks.getId()))
        .andExpect(jsonPath("$.subject.academicYear").value(2088))
        .andExpect(jsonPath("$.assignments.length()").value(2))
        .andExpect(jsonPath("$.assignments[0].grade").value(14.0))
        .andExpect(jsonPath("$.assignments[1].grade").doesNotExist())
        .andExpect(jsonPath("$.weightsComplete").value(true));
  }

  @Test
  @DisplayName("An edition the student isn't in is NOT_FOUND, the same as one that doesn't exist")
  void notYourEdition() throws Exception {
    // Act + Assert
    as(eva, "/students/me/subjects/" + networks.getId() + "/grades")
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    as(ana, "/students/me/subjects/" + (databases.getId() + 1000) + "/grades")
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("NOT_FOUND"));
  }

  @Test
  @DisplayName("A student with nothing gets no grades, no average and no levels (boundary)")
  void nothingYet() throws Exception {
    // Act + Assert
    as(eva, "/students/me/grades")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(0));
    as(eva, "/students/me/record")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.averageGrade").doesNotExist())
        .andExpect(jsonPath("$.categoryLevels.length()").value(0))
        .andExpect(jsonPath("$.history.length()").value(0));
  }

  @Test
  @DisplayName("Subjects in progress have grades but no average yet (boundary)")
  void inProgressOnly() throws Exception {
    // Act + Assert - rui has a grade in Networks but nothing finished
    as(rui, "/students/me/record")
        .andExpect(jsonPath("$.averageGrade").doesNotExist())
        .andExpect(jsonPath("$.history.length()").value(0));
  }

  @Test
  @DisplayName("The record has the ECTS-weighted average, the category levels and only the finished subjects")
  void record() throws Exception {
    // Act + Assert - (6 x 15 + 3 x 9) / 9 = 13
    as(ana, "/students/me/record")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.averageGrade").value(13.0))
        .andExpect(jsonPath("$.categoryLevels.length()").value(2))
        .andExpect(jsonPath("$.categoryLevels[0].categoryId").value(maths.getId()))
        .andExpect(jsonPath("$.categoryLevels[0].level").value(15.0))
        .andExpect(jsonPath("$.categoryLevels[1].categoryId").value(science.getId()))
        .andExpect(jsonPath("$.categoryLevels[1].level").value(9.0))
        .andExpect(jsonPath("$.history.length()").value(2))
        .andExpect(jsonPath("$.history[0].subjectName").value("IT Algebra"))
        .andExpect(jsonPath("$.history[0].academicYear").value(2087))
        .andExpect(jsonPath("$.history[0].status").value("PASSED"))
        .andExpect(jsonPath("$.history[1].subjectName").value("IT Physics"))
        .andExpect(jsonPath("$.history[1].status").value("FAILED"))
        .andExpect(jsonPath("$.history[1].finalGrade").value(9));
  }

  @Test
  @DisplayName("The average and category levels are the same numbers staff see on the student's record")
  void sameAsStaff() throws Exception {
    // Act + Assert
    mockMvc.perform(get("/students/" + ana.getNumber()).session(loginAs(STAFF)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.averageGrade").value(13.0))
        .andExpect(jsonPath("$.categoryLevels[0].level").value(15.0))
        .andExpect(jsonPath("$.categoryLevels[1].level").value(9.0));
  }

  @Test
  @DisplayName("A teacher gets 403 on all three")
  void teacherForbidden() throws Exception {
    // Arrange
    MockHttpSession session = loginAs(TEACHER);

    // Act + Assert
    for (String url : new String[] { "/students/me/grades", "/students/me/subjects/" + networks.getId() + "/grades",
        "/students/me/record" }) {
      mockMvc.perform(get(url).session(session))
          .andExpect(status().isForbidden())
          .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
    }
  }

  @Test
  @DisplayName("Nobody logged in gets 401")
  void notLoggedIn() throws Exception {
    // Act + Assert
    mockMvc.perform(get("/students/me/grades"))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
  }

}
