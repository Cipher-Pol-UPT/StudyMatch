package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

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
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.models.CustomChat;
import com.studymatch.models.Degree;
import com.studymatch.models.DirectChat;
import com.studymatch.models.Message;
import com.studymatch.models.PersonalityProfile;
import com.studymatch.models.Student;
import com.studymatch.models.Teacher;
import com.studymatch.repositories.ChatRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.MessageRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.TeacherRepository;

import jakarta.persistence.EntityManager;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class DeveloperBadgeIntegrationTest {

  private static final String PASSWORD = "Test1234";

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private DegreeRepository degreeRepository;

  @Autowired
  private StudentRepository studentRepository;

  @Autowired
  private TeacherRepository teacherRepository;

  @Autowired
  private ChatRepository chatRepository;

  @Autowired
  private MessageRepository messageRepository;

  @Autowired
  private EntityManager entityManager;

  @Autowired
  private PasswordEncoder passwordEncoder;

  private Degree degree;
  private Student dev;
  private Student ana;
  private Teacher teo;

  // Dev and the teacher Teo are developers, Ana isn't (rolled back after each test)
  @BeforeEach
  void setUp() {
    degree = degreeRepository.save(new Degree("IT Developer Badge Degree", 3));
    dev = saveStudent("it.developer.dev@example.com", "Dev Badge Test");
    ana = saveStudent("it.developer.ana@example.com", "Ana Badge Test");
    teo = new Teacher("it.developer.teo@example.com", "it.developer.teo@studymatch.com", "Teo Badge Test",
        passwordEncoder.encode(PASSWORD));
    teo.setMustChangePassword(false);
    teo = teacherRepository.save(teo);
    makeDeveloper(dev);
    makeDeveloper(teo);
  }

  private Student saveStudent(String personalEmail, String name) {
    Student student = new Student(personalEmail, name, passwordEncoder.encode(PASSWORD), degree, 1);
    student.setMustChangePassword(false);
    student.setPersonalityProfile(new PersonalityProfile(0.5, 0.5, 0.5, 0.5, 0.5));
    student = studentRepository.save(student);
    student.generateInstitutionalEmail("studymatch.com");
    return studentRepository.save(student);
  }

  // what backend/scripts/developers.sql does on the live database, there's no setter for it
  private void makeDeveloper(Object user) {
    ReflectionTestUtils.setField(user, "developer", true);
    entityManager.flush();
  }

  private MockHttpSession loginAs(String email) throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  // the profile

  @Test
  @DisplayName("A developer's profile says so, to them and to anyone who can see it")
  void profileShowsTheBadge() throws Exception {
    // Act + Assert
    mockMvc.perform(get("/students/me/profile").session(loginAs(dev.getInstitutionalEmail())))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.developer").value(true));
    mockMvc.perform(get("/students/" + dev.getNumber() + "/profile").session(loginAs(ana.getInstitutionalEmail())))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.developer").value(true))
        .andExpect(jsonPath("$.privateProfile").doesNotExist());
  }

  @Test
  @DisplayName("Everyone else's profile has the badge off, the default for every account")
  void profileWithoutTheBadge() throws Exception {
    // Act + Assert
    mockMvc.perform(get("/students/" + ana.getNumber() + "/profile").session(loginAs(dev.getInstitutionalEmail())))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.developer").value(false));
  }

  // chats

  @Test
  @DisplayName("The chat list and a DM's header show whether the other person is a developer")
  void chatListAndHeader() throws Exception {
    // Arrange
    DirectChat withTeo = chatRepository.save(new DirectChat(ana, teo));
    messageRepository.save(new Message(withTeo, teo, "hello"));
    MockHttpSession anaSession = loginAs(ana.getInstitutionalEmail());

    // Act + Assert
    mockMvc.perform(get("/chats/").session(anaSession))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[0].contact.number").value(teo.getNumber()))
        .andExpect(jsonPath("$[0].contact.developer").value(true))
        .andExpect(jsonPath("$[0].lastMessage.author.developer").value(true));
    mockMvc.perform(get("/chats/direct/" + teo.getNumber()).session(anaSession))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.contact.developer").value(true));
    mockMvc.perform(get("/chats/").session(loginAs(teo.getInstitutionalEmail())))
        .andExpect(jsonPath("$[0].contact.number").value(ana.getNumber()))
        .andExpect(jsonPath("$[0].contact.developer").value(false));
  }

  @Test
  @DisplayName("A group chat's members, its messages' authors and the people mentioned show the badge")
  void membersAuthorsAndMentions() throws Exception {
    // Arrange
    CustomChat group = chatRepository.save(new CustomChat("Badge group", null, ana, List.of(dev, teo)));
    messageRepository.save(new Message(group, dev, "from a developer"));
    MockHttpSession anaSession = loginAs(ana.getInstitutionalEmail());

    // Act + Assert
    mockMvc.perform(get("/chats/" + group.getId() + "/members").session(anaSession))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[?(@.number == " + ana.getNumber() + ")].developer").value(false))
        .andExpect(jsonPath("$[?(@.number == " + dev.getNumber() + ")].developer").value(true))
        .andExpect(jsonPath("$[?(@.number == " + teo.getNumber() + ")].developer").value(true));
    mockMvc.perform(get("/chats/" + group.getId() + "/messages").session(anaSession))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.messages[0].author.number").value(dev.getNumber()))
        .andExpect(jsonPath("$.messages[0].author.developer").value(true));
    mockMvc.perform(post("/chats/" + group.getId() + "/messages").session(anaSession).with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"text\":\"@Dev hi\",\"mentions\":[" + dev.getNumber() + "]}"))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.author.developer").value(false))
        .andExpect(jsonPath("$.mentions[0].number").value(dev.getNumber()))
        .andExpect(jsonPath("$.mentions[0].developer").value(true));
  }

  // nobody can set it

  @Test
  @DisplayName("Editing your profile with developer in the body doesn't make you one")
  void editingTheProfileDoesNotSetIt() throws Exception {
    // Arrange
    MockHttpSession anaSession = loginAs(ana.getInstitutionalEmail());

    // Act
    mockMvc.perform(put("/students/me/profile").session(anaSession).with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"developer\":true,\"skills\":[],\"interests\":[],\"languages\":[\"ENGLISH\"]}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.developer").value(false));

    // Assert
    entityManager.clear();
    assertFalse(studentRepository.findById(ana.getNumber()).orElseThrow().isDeveloper());
  }

}
