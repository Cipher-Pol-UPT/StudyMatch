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
class ListClassmatesIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String TEACHER = "it.classmates.teacher@studymatch.com";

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

  private Degree degree;
  private SubjectEdition edition;
  private Student ana;
  private Student rui;
  private Student eva;

  // one edition with classes T1 and T2: ana passed it in T1, rui is still in T2, eva isn't enrolled
  @BeforeEach
  void setUp() {
    Teacher teacher = new Teacher("it.classmates.teacher@example.com", TEACHER, "Test Teacher",
        passwordEncoder.encode(PASSWORD));
    teacher.setMustChangePassword(false);
    teacher = teacherRepository.save(teacher);

    degree = degreeRepository.save(new Degree("IT Classmates Degree", 3));
    Category category = categoryRepository.save(new Category("IT Classmates Category"));
    Subject subject = subjectRepository.save(new Subject("ITCLASSMATES", "IT Classmates Subject", 6, category));
    AcademicYear year = academicYearRepository.save(new AcademicYear(2095));
    edition = new SubjectEdition(subject, year, Set.of(teacher));
    edition.addClassSection("T1");
    edition.addClassSection("T2");
    edition = subjectEditionRepository.save(edition);

    ana = saveStudent("it.classmates.ana@example.com", "Ana Classmates");
    rui = saveStudent("it.classmates.rui@example.com", "Rui Classmates");
    eva = saveStudent("it.classmates.eva@example.com", "Eva Classmates");

    Enrolment passed = new Enrolment(ana, section("T1"));
    passed.setFinalGrade(14);
    enrolmentRepository.save(passed);
    enrolmentRepository.save(new Enrolment(rui, section("T2")));
  }

  private Student saveStudent(String personalEmail, String name) {
    Student student = new Student(personalEmail, name, passwordEncoder.encode(PASSWORD), degree, 1);
    student.setMustChangePassword(false);
    student.setPersonalityProfile(new PersonalityProfile(0.5, 0.5, 0.5, 0.5, 0.5));
    student = studentRepository.save(student);
    student.generateInstitutionalEmail("studymatch.com");
    return studentRepository.save(student);
  }

  private ClassSection section(String code) {
    return edition.getClassSections().stream().filter(section -> section.getCode().equals(code)).findFirst().orElseThrow();
  }

  private MockHttpSession loginAs(String email) throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  private ResultActions classmates(Long editionId, Student student) throws Exception {
    return mockMvc.perform(get("/subject-editions/" + editionId + "/classmates")
        .session(loginAs(student.getInstitutionalEmail())));
  }

  @Test
  @DisplayName("A student sees everyone enrolled, themselves included, by name with their number and class")
  void studentSeesClassmates() throws Exception {
    // Act + Assert - rui is still in progress and ana has passed, both show
    classmates(edition.getId(), rui)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(2))
        .andExpect(jsonPath("$[0].number").value(ana.getNumber()))
        .andExpect(jsonPath("$[0].name").value("Ana Classmates"))
        .andExpect(jsonPath("$[0].classSection").value("T1"))
        .andExpect(jsonPath("$[1].number").value(rui.getNumber()))
        .andExpect(jsonPath("$[1].classSection").value("T2"));
  }

  @Test
  @DisplayName("Only the public part shows: no grade, attendance, category level or personality profile")
  void onlyPublicPart() throws Exception {
    // Act + Assert - ana has a final grade and a personality profile, neither comes back
    classmates(edition.getId(), rui)
        .andExpect(jsonPath("$[0].length()").value(3))
        .andExpect(jsonPath("$[0].finalGrade").doesNotExist())
        .andExpect(jsonPath("$[0].attendance").doesNotExist())
        .andExpect(jsonPath("$[0].categoryLevel").doesNotExist())
        .andExpect(jsonPath("$[0].personalityProfile").doesNotExist());
  }

  @Test
  @DisplayName("A blocked account isn't listed")
  void blockedNotListed() throws Exception {
    // Arrange
    ana.block("test");
    studentRepository.save(ana);

    // Act + Assert
    classmates(edition.getId(), rui)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].number").value(rui.getNumber()));
  }

  @Test
  @DisplayName("The only student enrolled sees just themselves (boundary)")
  void onlyStudent() throws Exception {
    // Arrange - eva alone in a second edition
    SubjectEdition other = new SubjectEdition(edition.getSubject(), academicYearRepository.save(new AcademicYear(2096)),
        Set.copyOf(edition.getTeachers()));
    other.addClassSection("T1");
    other = subjectEditionRepository.save(other);
    enrolmentRepository.save(new Enrolment(eva, other.getClassSections().iterator().next()));

    // Act + Assert
    classmates(other.getId(), eva)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].number").value(eva.getNumber()));
  }

  @Test
  @DisplayName("A student who isn't enrolled gets NOT_FOUND, as if the edition didn't exist")
  void notEnrolled() throws Exception {
    // Act + Assert
    classmates(edition.getId(), eva)
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("NOT_FOUND"));
  }

  @Test
  @DisplayName("An edition that doesn't exist gets NOT_FOUND")
  void editionNotFound() throws Exception {
    // Act + Assert
    classmates(Long.MAX_VALUE, rui)
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("NOT_FOUND"));
  }

  @Test
  @DisplayName("A teacher gets 403")
  void teacherForbidden() throws Exception {
    // Act + Assert
    mockMvc.perform(get("/subject-editions/" + edition.getId() + "/classmates").session(loginAs(TEACHER)))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
  }

  @Test
  @DisplayName("Nobody logged in gets 401")
  void notLoggedIn() throws Exception {
    // Act + Assert
    mockMvc.perform(get("/subject-editions/" + edition.getId() + "/classmates"))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
  }

}
