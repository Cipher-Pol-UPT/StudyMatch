package com.studymatch.controllers;

import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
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
import com.studymatch.enums.NotificationType;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Assignment;
import com.studymatch.models.Category;
import com.studymatch.models.Chat;
import com.studymatch.models.Degree;
import com.studymatch.models.DirectChat;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Notification;
import com.studymatch.models.PersonalityProfile;
import com.studymatch.models.Student;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.models.User;
import com.studymatch.repositories.AcademicYearRepository;
import com.studymatch.repositories.AssignmentRepository;
import com.studymatch.repositories.CategoryRepository;
import com.studymatch.repositories.ChatRepository;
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
class UserPreferencesIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String TEACHER = "it.prefs.teacher@studymatch.com";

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
  @Autowired private ChatRepository chatRepository;
  @Autowired private NotificationRepository notificationRepository;

  private Degree degree;
  private SubjectEdition edition;
  private Assignment project;
  private Student ana;
  private Chat withRui;
  private MockHttpSession anaSession;
  private MockHttpSession ruiSession;
  private MockHttpSession teacherSession;

  // ana is in the teacher's class and has a DM with rui (rolled back after each test)
  @BeforeEach
  void setUp() throws Exception {
    Teacher teacher = new Teacher("it.prefs.teacher@example.com", TEACHER, "Prefs Teacher",
        passwordEncoder.encode(PASSWORD));
    teacher.setMustChangePassword(false);
    teacher = teacherRepository.save(teacher);

    degree = degreeRepository.save(new Degree("IT Prefs Degree", 3));
    Category category = categoryRepository.save(new Category("IT Prefs Category"));
    Subject subject = subjectRepository.save(new Subject("ITPREFS1", "IT Preferences", 6, category));
    edition = new SubjectEdition(subject, academicYearRepository.save(new AcademicYear(2087)), Set.of(teacher));
    edition.addClassSection("T1");
    edition = subjectEditionRepository.save(edition);
    project = assignmentRepository.save(new Assignment(edition, "Project", AssignmentType.PROJECT,
        LocalDate.of(2087, 12, 1), new BigDecimal("1.00"), null));

    ana = saveStudent("it.prefs.ana@example.com", "Ana Prefs");
    Student rui = saveStudent("it.prefs.rui@example.com", "Rui Prefs");
    enrolmentRepository.save(new Enrolment(ana, edition.getClassSections().iterator().next()));
    withRui = chatRepository.save(new DirectChat(ana, rui));

    anaSession = loginAs(ana.getInstitutionalEmail());
    ruiSession = loginAs(rui.getInstitutionalEmail());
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

  private ResultActions change(MockHttpSession session, String path, String body) throws Exception {
    return mockMvc.perform(put("/users/me/preferences/" + path).with(csrf()).session(session)
        .contentType(MediaType.APPLICATION_JSON)
        .content(body));
  }

  private void grade(String value) throws Exception {
    mockMvc.perform(put("/subject-editions/" + edition.getId() + "/assignments/" + project.getId()
        + "/grades/" + ana.getNumber()).with(csrf())
        .session(teacherSession)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"value\":" + value + "}"))
        .andExpect(status().isOk());
  }

  private void send(String text) throws Exception {
    mockMvc.perform(post("/chats/" + withRui.getId() + "/messages").with(csrf()).session(ruiSession)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"text\":\"" + text + "\"}"))
        .andExpect(status().isCreated());
  }

  private List<NotificationType> typesOf(User user) {
    return notificationRepository.findAll().stream()
        .filter(notification -> notification.getRecipient().getNumber().equals(user.getNumber()))
        .map(Notification::getType)
        .toList();
  }

  // viewing them

  @Test
  @DisplayName("A student starts with every category on, chats on ALL and StudyRoom suggestions on")
  void studentDefaults() throws Exception {
    // Act + Assert
    mockMvc.perform(get("/users/me/preferences").session(anaSession))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.categories.length()").value(7))
        .andExpect(jsonPath("$.categories[0].category").value("GRADES"))
        .andExpect(jsonPath("$.categories[6].category").value("MISSIONS"))
        .andExpect(jsonPath("$.categories[?(@.on == false)]").isEmpty())
        .andExpect(jsonPath("$.chatLevel").value("ALL"))
        .andExpect(jsonPath("$.studyRoomSuggestions").value(true));
  }

  @Test
  @DisplayName("A teacher only sees the schedule, and has no StudyRoom suggestions")
  void teacherDefaults() throws Exception {
    // Act + Assert
    mockMvc.perform(get("/users/me/preferences").session(teacherSession))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.categories.length()").value(1))
        .andExpect(jsonPath("$.categories[0].category").value("SCHEDULE"))
        .andExpect(jsonPath("$.categories[0].on").value(true))
        .andExpect(jsonPath("$.studyRoomSuggestions", nullValue()));
  }

  // categories

  @Test
  @DisplayName("Grades turned off: the switch shows off and a new grade notifies nobody")
  void gradesOff() throws Exception {
    // Act
    change(anaSession, "notifications/GRADES", "{\"on\":false}").andExpect(status().isNoContent());
    grade("14");

    // Assert
    mockMvc.perform(get("/users/me/preferences").session(anaSession))
        .andExpect(jsonPath("$.categories[0].on").value(false))
        .andExpect(jsonPath("$.categories[1].on").value(true));
    assertTrue(typesOf(ana).isEmpty());
  }

  @Test
  @DisplayName("Turned back on, the next grade notifies, the one given while off is never sent")
  void gradesBackOn() throws Exception {
    // Arrange
    change(anaSession, "notifications/GRADES", "{\"on\":false}").andExpect(status().isNoContent());
    grade("14");

    // Act
    change(anaSession, "notifications/GRADES", "{\"on\":true}").andExpect(status().isNoContent());
    grade("16");

    // Assert
    assertEquals(List.of(NotificationType.GRADE_CHANGED, NotificationType.FINAL_GRADE_SET).stream().sorted().toList(),
        typesOf(ana).stream().sorted().toList());
  }

  @Test
  @DisplayName("A teacher can't change a student's category or StudyRoom suggestions")
  void notForTeacher() throws Exception {
    // Act + Assert
    change(teacherSession, "notifications/GRADES", "{\"on\":false}")
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("PREFERENCE_NOT_FOR_ROLE"));
    change(teacherSession, "study-room-suggestions", "{\"on\":false}")
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("PREFERENCE_NOT_FOR_ROLE"));
  }

  @Test
  @DisplayName("A switch without on is 400 VALIDATION_FAILED")
  void switchMissing() throws Exception {
    // Act + Assert
    change(anaSession, "notifications/GRADES", "{}")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  @DisplayName("A student turns StudyRoom suggestions off")
  void suggestionsOff() throws Exception {
    // Act
    change(anaSession, "study-room-suggestions", "{\"on\":false}").andExpect(status().isNoContent());

    // Assert
    mockMvc.perform(get("/users/me/preferences").session(anaSession))
        .andExpect(jsonPath("$.studyRoomSuggestions").value(false))
        .andExpect(jsonPath("$.categories[?(@.on == false)]").isEmpty());
  }

  // chat level

  @Test
  @DisplayName("Chat level on MENTIONS: a chat without its own follows it, a message that doesn't mention her is "
      + "silent")
  void chatLevelFollowed() throws Exception {
    // Act
    change(anaSession, "chat-level", "{\"level\":\"MENTIONS\"}").andExpect(status().isNoContent());
    send("hi");

    // Assert
    assertTrue(typesOf(ana).isEmpty());
    mockMvc.perform(get("/chats/" + withRui.getId() + "/notification-level").session(anaSession))
        .andExpect(jsonPath("$.level").value("MENTIONS"))
        .andExpect(jsonPath("$.followsDefault").value(true));
  }

  @Test
  @DisplayName("A chat's own level wins over the chat level")
  void ownLevelWins() throws Exception {
    // Arrange
    change(anaSession, "chat-level", "{\"level\":\"NONE\"}").andExpect(status().isNoContent());

    // Act
    mockMvc.perform(put("/chats/" + withRui.getId() + "/notification-level").with(csrf()).session(anaSession)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"level\":\"ALL\"}"))
        .andExpect(status().isNoContent());
    send("hi");

    // Assert
    assertEquals(List.of(NotificationType.CHAT_MESSAGES), typesOf(ana));
    mockMvc.perform(get("/chats/" + withRui.getId() + "/notification-level").session(anaSession))
        .andExpect(jsonPath("$.level").value("ALL"))
        .andExpect(jsonPath("$.followsDefault").value(false))
        .andExpect(jsonPath("$.defaultLevel").value("NONE"));
  }

  @Test
  @DisplayName("A chat level is required, there's nothing for it to follow")
  void chatLevelMissing() throws Exception {
    // Act + Assert
    change(anaSession, "chat-level", "{}")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

}
