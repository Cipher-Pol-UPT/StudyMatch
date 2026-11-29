package com.studymatch.scheduling;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import com.studymatch.scheduling.TimetableChecks.Shortfall;
import com.studymatch.scheduling.TimetableProblem.Course;
import com.studymatch.scheduling.TimetableProblem.Room;

class TimetableChecksTest {

  private static final int ALL = (1 << 8) - 1;

  // 2 days of 8 slots, a theory room for 30 and a lab for 20, two people free all week
  private static TimetableProblem problem(List<Room> rooms, List<Course> courses, int[][] availability) {
    return new TimetableProblem(2, 8, rooms, courses, availability);
  }

  private static List<Room> bothRooms() {
    return List.of(new Room(30, 0), new Room(20, 1));
  }

  private static int[][] everyoneFree() {
    return new int[][] { { ALL, ALL }, { ALL, ALL } };
  }

  @ParameterizedTest(name = "type {0}, {1} students -> without a room {2}")
  @CsvSource({ "0, 30, false", "0, 31, true", "1, 20, false", "1, 21, true" })
  @DisplayName("A course without a room is one no room of its type has seats for")
  void withoutRoom(int type, int students, boolean flagged) {
    // Arrange
    TimetableProblem problem = problem(bothRooms(), List.of(new Course(2, students, type, new int[] { 0 })),
        everyoneFree());

    // Act
    List<Integer> courses = TimetableChecks.withoutRoom(problem);

    // Assert
    assertEquals(flagged ? List.of(0) : List.of(), courses);
  }

  @Test
  @DisplayName("A course whose type has no room at all is without a room")
  void withoutRoomOfType() {
    // Arrange
    TimetableProblem problem = problem(List.of(new Room(30, 0)), List.of(new Course(2, 10, 1, new int[] { 0 })),
        everyoneFree());

    // Act
    List<Integer> courses = TimetableChecks.withoutRoom(problem);

    // Assert
    assertEquals(List.of(0), courses);
  }

  @ParameterizedTest(name = "courses of {0} and {1} slots, 4 free -> short {2}")
  @CsvSource({ "2, 2, false", "2, 3, true" })
  @DisplayName("A person is short when their courses take more slots than they're free, all of them is enough")
  void busyPeople(int first, int second, boolean flagged) {
    // Arrange: person 0 is free 4 slots on day 1 and never on day 2
    int[][] availability = { { 0b1111, 0 }, { ALL, ALL } };
    List<Course> courses = List.of(new Course(first, 10, 0, new int[] { 0, 1 }),
        new Course(second, 10, 0, new int[] { 0, 1 }));
    TimetableProblem problem = problem(bothRooms(), courses, availability);

    // Act
    List<Shortfall> people = TimetableChecks.busyPeople(problem);

    // Assert
    assertEquals(flagged ? List.of(new Shortfall(0, first + second, 4)) : List.of(), people);
  }

  @ParameterizedTest(name = "{0} slots of theory in a 16-slot week -> full {1}")
  @CsvSource({ "16, false", "17, true" })
  @DisplayName("A room type is full when its courses take more slots than its rooms have in the week")
  void fullRoomTypes(int slots, boolean flagged) {
    // Arrange: one theory room, 2 days of 8 slots, courses of up to 8 slots each for different people
    List<Course> courses = new ArrayList<>();
    int[][] availability = new int[(slots + 7) / 8][];
    for (int left = slots, p = 0; left > 0; left -= 8, p++) {
      courses.add(new Course(Math.min(left, 8), 10, 0, new int[] { p }));
      availability[p] = new int[] { ALL, ALL };
    }
    TimetableProblem problem = problem(bothRooms(), courses, availability);

    // Act
    List<Shortfall> full = TimetableChecks.fullRoomTypes(problem, 2);

    // Assert
    assertEquals(flagged ? List.of(new Shortfall(0, slots, 16)) : List.of(), full);
  }

}
