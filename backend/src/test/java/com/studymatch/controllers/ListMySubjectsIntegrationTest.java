package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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

import com.studymatch.models.AcademicYear;
import com.studymatch.models.Category;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Degree;
import com.studymatch.models.Enrolment;
import com.studymatch.models.PersonalityProfile;
import com.studymatch.models.Student;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.repositories.AcademicYearRepository;
import com.studymatch.repositories.CategoryRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.EnrolmentRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ListMySubjectsIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String TEACHER = "it.mysubjects.teacher@studymatch.com";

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

  private Teacher teacher;
  private Degree degree;
  private Category category;
  private SubjectEdition oldAlgebra;
  private SubjectEdition networks;
  private SubjectEdition databases;
  private Student ana;
  private Student rui;
  private Student eva;

  // ana passed Algebra in 2097 and is taking Networks and Databases in 2098, rui only Networks, eva nothing
  @BeforeEach
  void setUp() {
    teacher = new Teacher("it.mysubjects.teacher@example.com", TEACHER, "Test Teacher",
        passwordEncoder.encode(PASSWORD));
    teacher.setMustChangePassword(false);
    teacher = teacherRepository.save(teacher);

    degree = degreeRepository.save(new Degree("IT My Subjects Degree", 3));
    category = categoryRepository.save(new Category("IT My Subjects Category"));
    AcademicYear older = academicYearRepository.save(new AcademicYear(2097));
    AcademicYear newer = academicYearRepository.save(new AcademicYear(2098));
    oldAlgebra = edition(subject("ITMYSUB1", "IT Algebra", 6), older);
    networks = edition(subject("ITMYSUB2", "IT Networks", 5), newer);
    databases = edition(subject("ITMYSUB3", "IT Databases", 6), newer);

    ana = saveStudent("it.mysubjects.ana@example.com", "Ana My Subjects");
    rui = saveStudent("it.mysubjects.rui@example.com", "Rui My Subjects");
    eva = saveStudent("it.mysubjects.eva@example.com", "Eva My Subjects");

    Enrolment passed = new Enrolment(ana, section(oldAlgebra));
    passed.setFinalGrade(15);
    enrolmentRepository.save(passed);
    enrolmentRepository.save(new Enrolment(ana, section(networks)));
    enrolmentRepository.save(new Enrolment(ana, section(databases)));
    enrolmentRepository.save(new Enrolment(rui, section(networks)));
  }

  private Subject subject(String code, String name, int ects) {
    return subjectRepository.save(new Subject(code, name, ects, category));
  }

  private SubjectEdition edition(Subject subject, AcademicYear year) {
    SubjectEdition edition = new SubjectEdition(subject, year, Set.of(teacher));
    edition.addClassSection("T1");
    return subjectEditionRepository.save(edition);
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

  private ResultActions mySubjects(Student student) throws Exception {
    return mockMvc.perform(get("/students/me/subjects").session(loginAs(student.getInstitutionalEmail())));
  }

  @Test
  @DisplayName("A student sees every edition they're enrolled in, newest year first, then by subject name")
  void newestYearFirst() throws Exception {
    // Act + Assert
    mySubjects(ana)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(3))
        .andExpect(jsonPath("$[0].subjectEditionId").value(databases.getId()))
        .andExpect(jsonPath("$[0].subjectCode").value("ITMYSUB3"))
        .andExpect(jsonPath("$[0].subjectName").value("IT Databases"))
        .andExpect(jsonPath("$[0].ects").value(6))
        .andExpect(jsonPath("$[0].academicYear").value(2098))
        .andExpect(jsonPath("$[0].classSection").value("T1"))
        .andExpect(jsonPath("$[1].subjectEditionId").value(networks.getId()))
        .andExpect(jsonPath("$[2].subjectEditionId").value(oldAlgebra.getId()));
  }

  @Test
  @DisplayName("A past edition still shows with its status and final grade, one in progress has no grade yet")
  void pastAndInProgress() throws Exception {
    // Act + Assert
    mySubjects(ana)
        .andExpect(jsonPath("$[2].status").value("PASSED"))
        .andExpect(jsonPath("$[2].finalGrade").value(15))
        .andExpect(jsonPath("$[0].status").value("IN_PROGRESS"))
        .andExpect(jsonPath("$[0].finalGrade").doesNotExist());
  }

  @Test
  @DisplayName("Only your own enrolments come back")
  void onlyYourOwn() throws Exception {
    // Act + Assert - rui shares Networks with ana but sees only that one
    mySubjects(rui)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].subjectEditionId").value(networks.getId()));
  }

  @Test
  @DisplayName("A student who isn't enrolled in anything gets an empty list (boundary)")
  void notEnrolledAnywhere() throws Exception {
    // Act + Assert
    mySubjects(eva)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(0));
  }

  @Test
  @DisplayName("A teacher gets 403")
  void teacherForbidden() throws Exception {
    // Act + Assert
    mockMvc.perform(get("/students/me/subjects").session(loginAs(TEACHER)))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
  }

  @Test
  @DisplayName("Nobody logged in gets 401")
  void notLoggedIn() throws Exception {
    // Act + Assert
    mockMvc.perform(get("/students/me/subjects"))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
  }

}
