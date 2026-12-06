package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.RateTutorRequestDTO;
import com.studymatch.enums.Mission;
import com.studymatch.enums.NotificationTarget;
import com.studymatch.enums.NotificationType;
import com.studymatch.models.Category;
import com.studymatch.models.Degree;
import com.studymatch.models.Notification;
import com.studymatch.models.PersonalityProfile;
import com.studymatch.models.Student;
import com.studymatch.models.StudyRoom;
import com.studymatch.models.Subject;
import com.studymatch.models.Teacher;
import com.studymatch.models.TutorApplication;
import com.studymatch.models.TutorRole;
import com.studymatch.repositories.CategoryRepository;
import com.studymatch.repositories.CoinTransactionRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.NoteRepository;
import com.studymatch.repositories.NotificationRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.StudyRoomRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;
import com.studymatch.repositories.TutorApplicationRepository;
import com.studymatch.repositories.TutorRoleRepository;
import com.studymatch.services.CoinTransactionService;
import com.studymatch.services.MissionService;
import com.studymatch.services.RatingService;
import com.studymatch.services.StudyRoomService;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class MissionIntegrationTest {

  private static final ZoneId LISBON = ZoneId.of("Europe/Lisbon");
  private static final LocalDate MONDAY = LocalDate.of(2026, 9, 7);

  @Autowired private MockMvc mvc;
  @Autowired private MissionService missions;
  @Autowired private CoinTransactionService coins;
  @Autowired private StudyRoomService studyRooms;
  @Autowired private RatingService ratings;
  @Autowired private StudentRepository students;
  @Autowired private DegreeRepository degrees;
  @Autowired private CoinTransactionRepository ledger;
  @Autowired private NoteRepository notes;
  @Autowired private TeacherRepository teachers;
  @Autowired private CategoryRepository categories;
  @Autowired private SubjectRepository subjects;
  @Autowired private TutorApplicationRepository applications;
  @Autowired private TutorRoleRepository tutors;
  @Autowired private StudyRoomRepository rooms;
  @Autowired private NotificationRepository notificationRepository;
  @MockitoBean private Clock missionClock;

  private Student ana;
  private Student rui;

  @BeforeEach
  void setUp() {
    when(missionClock.getZone()).thenReturn(LISBON);
    on(MONDAY);
    Degree degree = degrees.save(new Degree("Mission integration degree", 3));
    ana = student("ana", degree);
    rui = student("rui", degree);
  }

  private Student student(String name, Degree degree) {
    Student student = students.save(new Student(name + ".missions@example.com", name, "password", degree, 1));
    student.generateInstitutionalEmail("studymatch.com");
    student.setMustChangePassword(false);
    student.setPersonalityProfile(new PersonalityProfile(0.5, 0.5, 0.5, 0.5, 0.5));
    return students.saveAndFlush(student);
  }

  private void on(LocalDate date) {
    when(missionClock.instant()).thenReturn(date.atTime(12, 0).atZone(LISBON).toInstant());
  }

  private List<Notification> notificationsOf(Student student) {
    return notificationRepository.findByRecipientNumber(student.getNumber(), Pageable.unpaged()).getContent();
  }

  private int progress(Student student, Mission mission) {
    return missions.list(student.getNumber()).stream().filter(row -> row.mission() == mission)
        .findFirst().orElseThrow().progress();
  }

  private void sendPeerMessage() throws Exception {
    mvc.perform(post("/chats/direct/" + rui.getNumber() + "/messages")
        .with(user(ana.getInstitutionalEmail()).roles("STUDENT")).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"Shall we revise arrays?\"}"))
        .andExpect(status().isCreated());
  }

  private ResultActions addNote(String text) throws Exception {
    return mvc.perform(post("/notes/").with(user(ana.getInstitutionalEmail()).roles("STUDENT")).with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"text\":\"" + text + "\",\"colour\":\"YELLOW\",\"x\":10,\"y\":20}"));
  }

  @Test
  @DisplayName("Only students can read mission progress and coins, and a new wallet starts empty")
  void studentEndpoints() throws Exception {
    Teacher teacher = new Teacher("it.mission.viewer@example.com", "it.mission.viewer@studymatch.com", "Viewer", "password");
    teacher.setMustChangePassword(false);
    teachers.saveAndFlush(teacher);
    for (String endpoint : new String[] { "/students/me/missions", "/students/me/coins" }) {
      mvc.perform(get(endpoint)).andExpect(status().isUnauthorized());
      mvc.perform(get(endpoint).with(user(teacher.getInstitutionalEmail()).roles("TEACHER")))
          .andExpect(status().isForbidden());
    }
    mvc.perform(get("/students/me/missions").with(user(ana.getInstitutionalEmail()).roles("STUDENT")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(11))
        .andExpect(jsonPath("$[0].mission").value("SEND_MESSAGE"))
        .andExpect(jsonPath("$[0].coins").value(50))
        .andExpect(jsonPath("$[0].progress").value(0))
        .andExpect(jsonPath("$[0].resetsAt").value("2026-09-07T23:00:00Z"));
    mvc.perform(get("/students/me/coins").with(user(ana.getInstitutionalEmail()).roles("STUDENT")))
        .andExpect(status().isOk()).andExpect(jsonPath("$.balance").value(0));
  }

  @Test
  @DisplayName("Notes award once per day, only for actual writing, and other students earn separately")
  void notesAndResets() throws Exception {
    addNote("").andExpect(status().isCreated());
    assertEquals(0, coins.balance(ana.getNumber()));
    addNote("Review arrays").andExpect(status().isCreated());
    addNote("Review maps").andExpect(status().isCreated());
    assertEquals(50, coins.balance(ana.getNumber()));
    assertEquals(1, progress(ana, Mission.BUILD_YOUR_NOTEBOOK));
    assertEquals(0, coins.balance(rui.getNumber()));

    on(MONDAY.plusDays(1));
    assertEquals(0, progress(ana, Mission.MAKE_STUDY_NOTE));
    Long id = notes.findByOwner_NumberOrderByUpdatedAtAscIdAsc(ana.getNumber()).getLast().getId();
    mvc.perform(patch("/notes/" + id).with(user(ana.getInstitutionalEmail()).roles("STUDENT")).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"Review sets\"}"))
        .andExpect(status().isOk());
    assertEquals(2, progress(ana, Mission.BUILD_YOUR_NOTEBOOK));
    assertEquals(0, progress(ana, Mission.MAKE_STUDY_NOTE));

    on(MONDAY.plusDays(2));
    addNote("Prepare examples").andExpect(status().isCreated());
    assertEquals(200, coins.balance(ana.getNumber()));
    on(MONDAY.plusWeeks(1));
    assertEquals(0, progress(ana, Mission.BUILD_YOUR_NOTEBOOK));
    assertEquals(200, coins.balance(ana.getNumber()));
  }

  @Test
  @DisplayName("Completing a mission notifies the student once, with the mission and its coins")
  void completingNotifiesOnce() throws Exception {
    // Act
    addNote("").andExpect(status().isCreated());
    List<Notification> beforeCompleting = notificationsOf(ana);
    addNote("Review arrays").andExpect(status().isCreated());
    addNote("Review maps").andExpect(status().isCreated());

    // Assert
    assertTrue(beforeCompleting.isEmpty());
    List<Notification> sent = notificationsOf(ana);
    assertEquals(1, sent.size());
    assertEquals(NotificationType.MISSION_COMPLETED, sent.getFirst().getType());
    assertEquals(NotificationTarget.MISSION, sent.getFirst().getTarget());
    assertEquals("MAKE_STUDY_NOTE", sent.getFirst().getParams().get("mission"));
    assertEquals(50, sent.getFirst().getParams().get("coins"));
    assertTrue(notificationsOf(rui).isEmpty());
  }

  @Test
  @DisplayName("With Missions turned off the coins still come, but no notification")
  void turnedOffStillPays() throws Exception {
    // Arrange
    mvc.perform(put("/users/me/preferences/notifications/MISSIONS")
        .with(user(ana.getInstitutionalEmail()).roles("STUDENT")).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content("{\"on\":false}"))
        .andExpect(status().isNoContent());

    // Act
    addNote("Review arrays").andExpect(status().isCreated());

    // Assert
    assertEquals(50, coins.balance(ana.getNumber()));
    assertTrue(notificationsOf(ana).isEmpty());
  }

  @Test
  @DisplayName("One action that completes two missions sends a notification for each")
  void twoMissionsAtOnce() throws Exception {
    // Arrange
    sendPeerMessage();
    on(MONDAY.plusDays(1));

    // Act
    sendPeerMessage();

    // Assert
    List<String> completed = notificationsOf(ana).stream()
        .filter(notification -> notification.getType() == NotificationType.MISSION_COMPLETED)
        .map(notification -> (String) notification.getParams().get("mission")).sorted().toList();
    assertEquals(List.of("KEEP_IN_TOUCH", "SEND_MESSAGE", "SEND_MESSAGE"), completed);
  }

  @Test
  @DisplayName("Two dailies on three distinct days complete the weekly routine once")
  void distinctDailyCompletions() throws Exception {
    for (int day = 0; day < 3; day++) {
      on(MONDAY.plusDays(day));
      sendPeerMessage();
      sendPeerMessage();
      assertEquals(day, progress(ana, Mission.BUILD_A_ROUTINE));
      addNote("Today's goal").andExpect(status().isCreated());
      assertEquals(day + 1, progress(ana, Mission.BUILD_A_ROUTINE));
    }
    assertEquals(2, progress(ana, Mission.KEEP_IN_TOUCH));
    assertEquals(600, coins.balance(ana.getNumber()));
  }

  @Test
  @DisplayName("Store debits cannot overdraw and a retry records only one purchase")
  void ledgerDebits() throws Exception {
    sendPeerMessage();
    assertFalse(coins.spendForPurchase(ana.getNumber(), 10L, 51));
    assertTrue(coins.spendForPurchase(ana.getNumber(), 11L, 40));
    assertTrue(coins.spendForPurchase(ana.getNumber(), 11L, 40));
    assertEquals(-40, ledger.findByStudentNumberAndReference(ana.getNumber(), "purchase:11").orElseThrow().getAmount());
    assertEquals(10, coins.balance(ana.getNumber()));
    assertFalse(coins.spendForPurchase(ana.getNumber(), 12L, 11));
    assertEquals(0, coins.balance(rui.getNumber()));
  }

  @Test
  @DisplayName("A kept booking, confirmed attendance and a saved tutor rating earn separate rewards")
  void studyRoomMissions() {
    Teacher teacher = teachers.save(new Teacher("it.mission.teacher@example.com", "it.mission.teacher@studymatch.com",
        "Teacher", "password"));
    Subject subject = subjects.save(new Subject("IT-MISSION", "Missions sample", 6,
        categories.save(new Category("IT mission category"))));
    TutorRole role = tutors.save(applications.save(new TutorApplication(rui, subject, "I can help")).approve(teacher));
    LocalDateTime future = LocalDateTime.now().plusDays(1);
    StudyRoom room = new StudyRoom(role, future, future.plusHours(1), 5, "Revision", "https://meet.google.com/abc-defg-hij");
    Student left = student("left", ana.getDegree());
    room.join(ana);
    room.join(left);
    room.leave(left);
    rooms.saveAndFlush(room);
    missions.creditStartedBookings();
    assertEquals(0, coins.balance(ana.getNumber()));

    LocalDateTime ended = LocalDateTime.now().minusMinutes(1);
    ReflectionTestUtils.setField(room, "startsAt", ended.minusHours(1));
    ReflectionTestUtils.setField(room, "endsAt", ended);
    rooms.saveAndFlush(room);
    when(missionClock.instant()).thenReturn(ended.plusMinutes(1).atZone(ZoneId.systemDefault()).toInstant());
    missions.creditStartedBookings();
    missions.creditStartedBookings();
    assertEquals(100, coins.balance(ana.getNumber()));
    assertEquals(0, coins.balance(left.getNumber()));

    studyRooms.confirmAttendance(rui.getNumber(), room.getId(), Set.of(ana.getNumber()));
    ratings.rate(room.getId(), ana.getNumber(), new RateTutorRequestDTO(3, null));
    assertEquals(300, coins.balance(ana.getNumber()));
    assertEquals(100, coins.balance(rui.getNumber()));
  }
}
