package com.studymatch.controllers;

import static org.hamcrest.Matchers.contains;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Arrays;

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

import com.studymatch.enums.HomeCard;
import com.studymatch.models.Degree;
import com.studymatch.models.PersonalityProfile;
import com.studymatch.models.Student;
import com.studymatch.models.Teacher;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.TeacherRepository;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class HomeLayoutIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String TEACHER = "it.home.teacher@studymatch.com";

  @Autowired private MockMvc mockMvc;
  @Autowired private PasswordEncoder passwordEncoder;
  @Autowired private TeacherRepository teacherRepository;
  @Autowired private DegreeRepository degreeRepository;
  @Autowired private StudentRepository studentRepository;

  private Degree degree;
  private MockHttpSession anaSession;
  private MockHttpSession ruiSession;
  private MockHttpSession teacherSession;

  // two students and a teacher (rolled back after each test)
  @BeforeEach
  void setUp() throws Exception {
    Teacher teacher = new Teacher("it.home.teacher@example.com", TEACHER, "Home Teacher",
        passwordEncoder.encode(PASSWORD));
    teacher.setMustChangePassword(false);
    teacherRepository.save(teacher);
    degree = degreeRepository.save(new Degree("IT Home Degree", 3));

    anaSession = loginAs(saveStudent("it.home.ana@example.com", "Ana Home").getInstitutionalEmail());
    ruiSession = loginAs(saveStudent("it.home.rui@example.com", "Rui Home").getInstitutionalEmail());
    teacherSession = loginAs(TEACHER);
  }

  private Student saveStudent(String personalEmail, String name) {
    Student student = new Student(personalEmail, name, passwordEncoder.encode(PASSWORD), degree, 1);
    student.setMustChangePassword(false);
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

  private ResultActions save(MockHttpSession session, String cards) throws Exception {
    return mockMvc.perform(put("/users/me/home").with(csrf()).session(session)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"cards\":[" + cards + "]}"));
  }

  private ResultActions read(MockHttpSession session) throws Exception {
    return mockMvc.perform(get("/users/me/home").session(session));
  }

  @Test
  @DisplayName("A student who never changed it gets every card in the current order, all showing")
  void defaults() throws Exception {
    // Act + Assert
    read(anaSession)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.cards.length()").value(7))
        .andExpect(jsonPath("$.cards[0].card").value("STUDENT_PASS"))
        .andExpect(jsonPath("$.cards[6].card").value("STICKY_NOTES"))
        .andExpect(jsonPath("$.cards[?(@.visible == false)]").isEmpty());
  }

  @Test
  @DisplayName("A saved layout comes back in its order, hidden cards off and the ones left out at the end")
  void saveAndRead() throws Exception {
    // Act
    save(anaSession, "{\"card\":\"STICKY_NOTES\",\"visible\":true},{\"card\":\"STUDENT_PASS\",\"visible\":false}")
        .andExpect(status().isNoContent());

    // Assert
    read(anaSession)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.cards.length()").value(7))
        .andExpect(jsonPath("$.cards[0].card").value("STICKY_NOTES"))
        .andExpect(jsonPath("$.cards[0].visible").value(true))
        .andExpect(jsonPath("$.cards[1].card").value("STUDENT_PASS"))
        .andExpect(jsonPath("$.cards[1].visible").value(false))
        .andExpect(jsonPath("$.cards[2].card").value("GETTING_STARTED"))
        .andExpect(jsonPath("$.cards[2].visible").value(true))
        .andExpect(jsonPath("$.cards[6].card").value("WEEK"));
  }

  @Test
  @DisplayName("Saving again replaces the layout")
  void saveAgain() throws Exception {
    // Arrange
    save(anaSession, "{\"card\":\"WEEK\",\"visible\":false}").andExpect(status().isNoContent());

    // Act
    save(anaSession, "{\"card\":\"TUTORING\",\"visible\":true}").andExpect(status().isNoContent());

    // Assert
    read(anaSession)
        .andExpect(jsonPath("$.cards[0].card").value("TUTORING"))
        .andExpect(jsonPath("$.cards[?(@.visible == false)]").isEmpty());
  }

  @Test
  @DisplayName("One student's layout doesn't change another's")
  void ownLayout() throws Exception {
    // Act
    save(anaSession, "{\"card\":\"WEEK\",\"visible\":false}").andExpect(status().isNoContent());

    // Assert
    read(ruiSession)
        .andExpect(jsonPath("$.cards[0].card").value("STUDENT_PASS"))
        .andExpect(jsonPath("$.cards[?(@.visible == false)]").isEmpty());
  }

  @Test
  @DisplayName("The same card twice is 400 HOME_CARD_REPEATED and nothing is saved")
  void repeated() throws Exception {
    // Act + Assert
    save(anaSession, "{\"card\":\"WEEK\",\"visible\":true},{\"card\":\"WEEK\",\"visible\":false}")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("HOME_CARD_REPEATED"));
    // the whole default, so a save that went through partly (WEEK hidden, or the order changed) fails too
    read(anaSession)
        .andExpect(jsonPath("$.cards[*].card", contains(Arrays.stream(HomeCard.values()).map(HomeCard::name).toArray())))
        .andExpect(jsonPath("$.cards[?(@.visible == false)]").isEmpty());
  }

  @Test
  @DisplayName("A card that doesn't exist or one without visible is 400 VALIDATION_FAILED")
  void invalid() throws Exception {
    // Act + Assert
    save(anaSession, "{\"card\":\"NEWS\",\"visible\":true}")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
    save(anaSession, "{\"card\":\"WEEK\"}")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  @DisplayName("A teacher has no student home to read or save")
  void notForTeacher() throws Exception {
    // Act + Assert
    read(teacherSession)
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
    save(teacherSession, "{\"card\":\"WEEK\",\"visible\":true}")
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
  }

}
