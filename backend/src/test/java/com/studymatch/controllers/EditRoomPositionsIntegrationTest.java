package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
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
class EditRoomPositionsIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String BUILDING = "IT Layout Building";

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

  // floor 1: IT.101 at (0,0) and IT.102 at (20,0), both 20 x 20
  private Room first;
  private Room second;

  @BeforeEach
  void setUp() {
    first = roomRepository.save(new Room("IT.101", BUILDING, 1, RoomType.CLASSROOM, 30, 0, 0, 20, 20));
    second = roomRepository.save(new Room("IT.102", BUILDING, 1, RoomType.LAB, 24, 20, 0, 20, 20));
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

  private static String position(Long id, int x, int y, int width, int depth) {
    return "{\"id\":" + id + ",\"x\":" + x + ",\"y\":" + y + ",\"width\":" + width + ",\"depth\":" + depth + "}";
  }

  private static String layout(String building, int floor, String... positions) {
    return "{\"building\":\"" + building + "\",\"floor\":" + floor + ",\"rooms\":[" + String.join(",", positions)
        + "]}";
  }

  private ResultActions save(MockHttpSession session, String body) throws Exception {
    return mockMvc.perform(put("/rooms/layout").with(csrf()).session(session)
        .contentType(MediaType.APPLICATION_JSON)
        .content(body));
  }

  private List<Integer> positionInDatabase(Room room) {
    Room saved = roomRepository.findById(room.getId()).orElseThrow();
    return List.of(saved.getX(), saved.getY(), saved.getWidth(), saved.getDepth());
  }

  @Test
  @DisplayName("Staff swaps two rooms in one save: 200 with the floor in code order, both moved")
  void staffSwapsRooms() throws Exception {
    // Arrange
    MockHttpSession staff = loginAsStaff();

    // Act
    save(staff, layout(BUILDING, 1, position(first.getId(), 20, 0, 20, 20), position(second.getId(), 0, 0, 20, 20)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(2))
        .andExpect(jsonPath("$[0].code").value("IT.101"))
        .andExpect(jsonPath("$[0].x").value(20))
        .andExpect(jsonPath("$[1].code").value("IT.102"))
        .andExpect(jsonPath("$[1].x").value(0));

    // Assert
    assertEquals(List.of(20, 0, 20, 20), positionInDatabase(first));
    assertEquals(List.of(0, 0, 20, 20), positionInDatabase(second));
  }

  @Test
  @DisplayName("A room left out keeps its place, and the building matches whatever its case")
  void roomLeftOutStays() throws Exception {
    // Arrange
    MockHttpSession staff = loginAsStaff();

    // Act
    save(staff, layout(" it layout building ", 1, position(second.getId(), 50, 50, 30, 10)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[0].x").value(0))
        .andExpect(jsonPath("$[1].width").value(30));

    // Assert
    assertEquals(List.of(0, 0, 20, 20), positionInDatabase(first));
    assertEquals(List.of(50, 50, 30, 10), positionInDatabase(second));
  }

  @Test
  @DisplayName("Resizing a room up to the edge of another and of the grid is fine (boundary)")
  void upToTheEdges() throws Exception {
    // Arrange
    MockHttpSession staff = loginAsStaff();

    // Act + Assert
    save(staff, layout(BUILDING, 1, position(second.getId(), 20, 0, 80, 100)))
        .andExpect(status().isOk());
  }

  @Test
  @DisplayName("Moving onto a room left out is 409 ROOMS_OVERLAP naming both")
  void overlapIsRefused() throws Exception {
    // Arrange
    MockHttpSession staff = loginAsStaff();

    // Act + Assert
    save(staff, layout(BUILDING, 1, position(second.getId(), 19, 0, 20, 20)))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ROOMS_OVERLAP"))
        .andExpect(jsonPath("$.params.first").value("IT.101"))
        .andExpect(jsonPath("$.params.second").value("IT.102"));
  }

  @Test
  @DisplayName("An inactive room doesn't take up space, and can't be moved here (ROOM_NOT_ON_FLOOR)")
  void inactiveRoom() throws Exception {
    // Arrange
    first.setActive(false);
    roomRepository.save(first);
    MockHttpSession staff = loginAsStaff();

    // Act + Assert
    save(staff, layout(BUILDING, 1, position(second.getId(), 0, 0, 20, 20)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1));
    save(staff, layout(BUILDING, 1, position(first.getId(), 50, 50, 20, 20)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("ROOM_NOT_ON_FLOOR"));
  }

  @Test
  @DisplayName("A room on another floor is 400 ROOM_NOT_ON_FLOOR")
  void roomOnAnotherFloor() throws Exception {
    // Arrange
    MockHttpSession staff = loginAsStaff();

    // Act + Assert
    save(staff, layout(BUILDING, 2, position(first.getId(), 50, 50, 20, 20)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("ROOM_NOT_ON_FLOOR"));
  }

  @Test
  @DisplayName("A room that doesn't exist is 404")
  void unknownRoom() throws Exception {
    // Arrange
    MockHttpSession staff = loginAsStaff();

    // Act + Assert
    save(staff, layout(BUILDING, 1, position(-1L, 50, 50, 20, 20)))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("NOT_FOUND"));
  }

  @Test
  @DisplayName("One cell past the grid is 400 ROOM_OUTSIDE_FLOOR (boundary)")
  void pastTheGrid() throws Exception {
    // Arrange
    MockHttpSession staff = loginAsStaff();

    // Act + Assert
    save(staff, layout(BUILDING, 1, position(second.getId(), 20, 0, 81, 20)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("ROOM_OUTSIDE_FLOOR"));
  }

  @Test
  @DisplayName("The same room twice, no rooms, or a bad size is 400 VALIDATION_FAILED")
  void invalidLayouts() throws Exception {
    // Arrange
    MockHttpSession staff = loginAsStaff();

    // Act + Assert
    save(staff, layout(BUILDING, 1, position(first.getId(), 0, 0, 20, 20), position(first.getId(), 0, 0, 10, 10)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
    save(staff, layout(BUILDING, 1))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
    save(staff, layout(BUILDING, 1, position(first.getId(), 0, 0, 0, 20)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  @DisplayName("A Teacher can't edit room positions: 403")
  void teacherIsForbidden() throws Exception {
    // Arrange
    MockHttpSession teacher = loginAsTeacher();

    // Act + Assert
    save(teacher, layout(BUILDING, 1, position(first.getId(), 50, 50, 20, 20)))
        .andExpect(status().isForbidden());
  }

}
