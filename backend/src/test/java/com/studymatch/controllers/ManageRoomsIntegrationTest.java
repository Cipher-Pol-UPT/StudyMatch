package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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

import com.studymatch.enums.RoomType;
import com.studymatch.models.Room;
import com.studymatch.models.Staff;
import com.studymatch.models.Teacher;
import com.studymatch.repositories.RoomRepository;
import com.studymatch.repositories.StaffRepository;
import com.studymatch.repositories.TeacherRepository;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ManageRoomsIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String BUILDING = "IT Building";

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private StaffRepository staffRepository;

  @Autowired
  private TeacherRepository teacherRepository;

  @Autowired
  private RoomRepository roomRepository;

  @Autowired
  private PasswordEncoder passwordEncoder;

  private Room existing;

  @BeforeEach
  void setUp() {
    existing = roomRepository.save(new Room("IT.101", BUILDING, 1, RoomType.CLASSROOM, 30, "it/s101"));
  }

  private MockHttpSession loginAsStaff() throws Exception {
    Staff staff = new Staff("it.staff@example.com", "it.staff@studymatch.com", "Test Staff", passwordEncoder.encode(PASSWORD));
    staff.setMustChangePassword(false);
    staffRepository.save(staff);
    return loginAs("it.staff@studymatch.com");
  }

  private MockHttpSession loginAsTeacher() throws Exception {
    Teacher teacher = new Teacher("it.teacher@example.com", "it.teacher@studymatch.com", "Test Teacher",
        passwordEncoder.encode(PASSWORD));
    teacher.setMustChangePassword(false);
    teacherRepository.save(teacher);
    return loginAs("it.teacher@studymatch.com");
  }

  private MockHttpSession loginAs(String email) throws Exception {
    MvcResult result = mockMvc.perform(post("/users/login").with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
        .andReturn();
    assertEquals(200, result.getResponse().getStatus());
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  private ResultActions setActive(MockHttpSession session, Long id, boolean active) throws Exception {
    return mockMvc.perform(put("/rooms/" + id + (active ? "/activate" : "/deactivate")).with(csrf()).session(session));
  }

  private boolean activeInDatabase(Long id) {
    return roomRepository.findById(id).orElseThrow().isActive();
  }

  // deactivate and activate

  @Test
  @DisplayName("Staff deactivates a room: 200, inactive and still there")
  void deactivate() throws Exception {
    // Arrange
    MockHttpSession staff = loginAsStaff();

    // Act
    setActive(staff, existing.getId(), false)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.active").value(false))
        .andExpect(jsonPath("$.space").value("it/s101"));

    // Assert
    assertFalse(activeInDatabase(existing.getId()));
  }

  @Test
  @DisplayName("A deactivated room is activated again")
  void activateAgain() throws Exception {
    // Arrange
    MockHttpSession staff = loginAsStaff();
    setActive(staff, existing.getId(), false).andExpect(status().isOk());

    // Act
    setActive(staff, existing.getId(), true)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.active").value(true));

    // Assert
    assertTrue(activeInDatabase(existing.getId()));
  }

  // who can do what

  @Test
  @DisplayName("A teacher sees the rooms, inactive ones included")
  void teacherListsRooms() throws Exception {
    // Arrange
    Room inactive = new Room("IT.102", BUILDING, 1, RoomType.LAB, 20, "it/s102");
    inactive.setActive(false);
    roomRepository.save(inactive);
    MockHttpSession teacher = loginAsTeacher();

    // Act + Assert
    mockMvc.perform(get("/rooms/").session(teacher))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[?(@.code == 'IT.101')].active").value(true))
        .andExpect(jsonPath("$[?(@.code == 'IT.102')].active").value(false));
    mockMvc.perform(get("/rooms/" + existing.getId()).session(teacher))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.code").value("IT.101"))
        .andExpect(jsonPath("$.space").value("it/s101"))
        .andExpect(jsonPath("$.x").doesNotExist());
  }

  @Test
  @DisplayName("A teacher can't deactivate rooms (403 ACCESS_DENIED)")
  void teacherIsDenied() throws Exception {
    // Arrange
    MockHttpSession teacher = loginAsTeacher();

    // Act + Assert
    setActive(teacher, existing.getId(), false)
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
    assertTrue(activeInDatabase(existing.getId()));
  }

  @Test
  @DisplayName("Nobody registers, edits or moves rooms anymore, they come from the campus model")
  void noRegisterEditOrLayout() throws Exception {
    // Arrange
    MockHttpSession staff = loginAsStaff();
    String body = "{\"code\":\"IT.103\",\"building\":\"" + BUILDING + "\",\"floor\":1,\"type\":\"LAB\",\"capacity\":30}";

    // Act + Assert
    mockMvc.perform(post("/rooms/").with(csrf()).session(staff).contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().is4xxClientError());
    mockMvc.perform(put("/rooms/" + existing.getId()).with(csrf()).session(staff)
        .contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().is4xxClientError());
    mockMvc.perform(put("/rooms/layout").with(csrf()).session(staff).contentType(MediaType.APPLICATION_JSON)
        .content("{\"building\":\"" + BUILDING + "\",\"floor\":1,\"rooms\":[]}"))
        .andExpect(status().is4xxClientError());
    assertFalse(roomRepository.findAll().stream().anyMatch(room -> room.getCode().equals("IT.103")));
  }

  @Test
  @DisplayName("Without logging in it's 401")
  void notLoggedIn() throws Exception {
    mockMvc.perform(get("/rooms/")).andExpect(status().isUnauthorized());
  }

}
