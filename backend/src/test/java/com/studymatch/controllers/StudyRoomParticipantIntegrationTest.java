package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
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
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.studymatch.models.Category;
import com.studymatch.models.Degree;
import com.studymatch.models.PersonalityProfile;
import com.studymatch.models.Student;
import com.studymatch.models.StudyRoom;
import com.studymatch.models.Subject;
import com.studymatch.models.Teacher;
import com.studymatch.models.TutorApplication;
import com.studymatch.models.TutorRole;
import com.studymatch.repositories.CategoryRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.NotificationRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.StudyRoomRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;
import com.studymatch.repositories.TutorApplicationRepository;
import com.studymatch.repositories.TutorRoleRepository;

// leaving and joining the way the app does (#682): the controller loads the student and the service the room in
// separate transactions, so they're not the same instances. Not @Transactional, so it cleans up after itself
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class StudyRoomParticipantIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String LINK = "https://meet.google.com/abc-defg-hij";

  @Autowired
  private MockMvc mockMvc;
  @Autowired
  private PasswordEncoder passwordEncoder;
  @Autowired
  private PlatformTransactionManager transactionManager;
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
  private TutorApplicationRepository tutorApplicationRepository;
  @Autowired
  private TutorRoleRepository tutorRoleRepository;
  @Autowired
  private StudyRoomRepository studyRoomRepository;
  @Autowired
  private NotificationRepository notificationRepository;

  private TransactionTemplate transaction;
  private Degree degree;
  private Teacher teacher;
  private Category category;
  private Subject subject;
  private Student tutor;
  private Student participant;
  private TutorApplication application;
  private TutorRole tutorRole;
  private StudyRoom room;

  // a tutor's room for tomorrow that the participant joined
  @BeforeEach
  void setUp() {
    transaction = new TransactionTemplate(transactionManager);
    degree = degreeRepository.save(new Degree("IT Participant Degree", 3));
    teacher = teacherRepository.save(new Teacher("it.participant.teacher@example.com",
        "it.participant.teacher@studymatch.com", "Test Teacher", passwordEncoder.encode(PASSWORD)));
    category = categoryRepository.save(new Category("IT Participant Category"));
    subject = subjectRepository.save(new Subject("IT-PART-MATH", "Test Maths", 6, category));
    tutor = saveStudent("it.participant.tutor@example.com", "Tutor Test");
    participant = saveStudent("it.participant.student@example.com", "Participant Test");
    application = tutorApplicationRepository.save(new TutorApplication(tutor, subject, "test motivation"));
    tutorRole = tutorRoleRepository.save(application.approve(teacher));

    room = new StudyRoom(tutorRole, tomorrowAt(14), tomorrowAt(16), 5, "test room", LINK);
    room.join(participant);
    room = studyRoomRepository.save(room);
  }

  @AfterEach
  void cleanUp() {
    transaction.executeWithoutResult(status -> {
      for (Student student : List.of(tutor, participant)) {
        notificationRepository.deleteAll(notificationRepository
            .findByRecipientNumber(student.getNumber(), Pageable.unpaged()).getContent());
      }
    });
    studyRoomRepository.deleteById(room.getId());
    tutorRoleRepository.delete(tutorRole);
    tutorApplicationRepository.delete(application);
    studentRepository.deleteAll(List.of(tutor, participant));
    subjectRepository.delete(subject);
    categoryRepository.delete(category);
    teacherRepository.delete(teacher);
    degreeRepository.delete(degree);
  }

  private Student saveStudent(String personalEmail, String name) {
    Student student = new Student(personalEmail, name, passwordEncoder.encode(PASSWORD), degree, 1);
    student.setMustChangePassword(false);
    student.setPersonalityProfile(new PersonalityProfile(0.5, 0.5, 0.5, 0.5, 0.5));
    student = studentRepository.save(student);
    student.generateInstitutionalEmail("studymatch.com");
    return studentRepository.save(student);
  }

  private MockHttpSession login(Student student) throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + student.getInstitutionalEmail() + "\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  private ResultActions perform(String action, Student student) throws Exception {
    return mockMvc.perform(post("/study-rooms/" + room.getId() + "/" + action).with(csrf()).session(login(student)));
  }

  private static LocalDateTime tomorrowAt(int hour) {
    return LocalDateTime.now().plusDays(1).truncatedTo(ChronoUnit.DAYS).withHour(hour);
  }

  @Test
  @DisplayName("A participant leaves and their place is freed")
  void participantLeaves() throws Exception {
    // Act + Assert
    perform("leave", participant)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.participantCount").value(0));

    int left = transaction.execute(status ->
        studyRoomRepository.findById(room.getId()).orElseThrow().getParticipations().size());
    assertEquals(0, left);
  }

  @Test
  @DisplayName("Joining the same room twice is ALREADY_JOINED_STUDYROOM")
  void joinTwice() throws Exception {
    perform("join", participant)
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ALREADY_JOINED_STUDYROOM"));
  }

  @Test
  @DisplayName("A tutor joining their own room is TUTOR_CANNOT_JOIN_OWN_STUDYROOM")
  void tutorJoinsOwnRoom() throws Exception {
    perform("join", tutor)
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("TUTOR_CANNOT_JOIN_OWN_STUDYROOM"));
  }

}
