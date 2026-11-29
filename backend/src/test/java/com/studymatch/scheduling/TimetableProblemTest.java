package com.studymatch.scheduling;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import com.studymatch.scheduling.TimetableProblem.Course;
import com.studymatch.scheduling.TimetableProblem.Room;

class TimetableProblemTest {

  private static final int ALL = (1 << 8) - 1;

  // 2 days of 8 slots, a theory room for 30 and a lab for 20; person 0 teaches, person 1 is a student set
  private static TimetableProblem problem(List<Course> courses, int[][] availability) {
    return new TimetableProblem(2, 8, List.of(new Room(30, 0), new Room(20, 1)), courses, availability);
  }

  private static int[][] everyoneFree(int persons) {
    int[][] availability = new int[persons][];
    for (int p = 0; p < persons; p++) {
      availability[p] = new int[] { ALL, ALL };
    }
    return availability;
  }

  @ParameterizedTest(name = "{0} days x {1} slots -> valid {2}")
  @CsvSource({ "1, 1, true", "0, 8, false", "1, 0, false", "1, 31, true", "1, 32, false" })
  @DisplayName("A week needs at least one day and between 1 and 31 slots a day")
  void weekLimits(int days, int slotsPerDay, boolean valid) {
    // Arrange
    int[][] availability = { new int[Math.max(days, 0)] };

    // Act + Assert
    if (valid) {
      assertDoesNotThrow(() -> new TimetableProblem(days, slotsPerDay, List.of(), List.of(), availability));
    } else {
      assertThrows(IllegalArgumentException.class,
          () -> new TimetableProblem(days, slotsPerDay, List.of(), List.of(), availability));
    }
  }

  @ParameterizedTest(name = "length {0} -> valid {1}")
  @CsvSource({ "0, false", "1, true", "8, true", "9, false" })
  @DisplayName("A course is at least one slot long and fits in a day")
  void courseLength(int length, boolean valid) {
    // Arrange
    List<Course> courses = List.of(new Course(length, 10, 0, new int[] { 0 }));

    // Act + Assert
    if (valid) {
      assertDoesNotThrow(() -> problem(courses, everyoneFree(1)));
    } else {
      assertThrows(IllegalArgumentException.class, () -> problem(courses, everyoneFree(1)));
    }
  }

  @Test
  @DisplayName("A course needs people, all different and all known")
  void coursePeople() {
    // Act + Assert
    assertThrows(IllegalArgumentException.class,
        () -> problem(List.of(new Course(1, 10, 0, new int[0])), everyoneFree(2)));
    assertThrows(IllegalArgumentException.class,
        () -> problem(List.of(new Course(1, 10, 0, new int[] { 0, 0 })), everyoneFree(2)));
    assertThrows(IllegalArgumentException.class,
        () -> problem(List.of(new Course(1, 10, 0, new int[] { 2 })), everyoneFree(2)));
    assertThrows(IllegalArgumentException.class,
        () -> problem(List.of(new Course(1, 10, 0, new int[] { -1 })), everyoneFree(2)));
  }

  @Test
  @DisplayName("Every person has one availability mask per day")
  void availabilityPerDay() {
    // Act + Assert
    assertThrows(IllegalArgumentException.class, () -> problem(List.of(), new int[][] { { ALL } }));
  }

  @Test
  @DisplayName("Availability outside the day is dropped")
  void availabilityOutsideDay() {
    // Arrange
    TimetableProblem p = problem(List.of(), new int[][] { { -1, 1 << 8 } });

    // Assert
    assertEquals(ALL, p.availability(0, 0));
    assertEquals(0, p.availability(0, 1));
  }

  @ParameterizedTest(name = "length {0} from slot {1} -> block {2}")
  @CsvSource({ "2, 0, 3", "2, 6, 192", "2, 7, 0", "1, 7, 128", "1, -1, 0" })
  @DisplayName("A block covers the course's slots and never runs past the end of the day")
  void block(int length, int slot, int block) {
    // Arrange
    TimetableProblem p = problem(List.of(new Course(length, 10, 0, new int[] { 0 })), everyoneFree(1));

    // Act + Assert
    assertEquals(block, p.block(0, slot));
  }

  @Test
  @DisplayName("A course can only start where every one of its people is free for the whole block")
  void legalStarts() {
    // Arrange: the teacher is free in slots 0-3, the student set in slots 1-7
    TimetableProblem p = problem(List.of(new Course(2, 10, 0, new int[] { 0, 1 })),
        new int[][] { { 0b1111, 0 }, { 0b1111_1110, ALL } });

    // Act + Assert: starts 1 (slots 1-2) and 2 (slots 2-3); nothing on day 1, the teacher is away
    assertEquals(0b110, p.legalStarts(0, 0));
    assertEquals(0, p.legalStarts(0, 1));
  }

  @ParameterizedTest(name = "{0} students, room {1} -> fits {2}")
  @CsvSource({ "30, 0, true", "31, 0, false", "20, 1, false" })
  @DisplayName("A room fits when its type matches and it has a seat for every student")
  void roomFits(int students, int room, boolean fits) {
    // Arrange
    TimetableProblem p = problem(List.of(new Course(1, students, 0, new int[] { 0 })), everyoneFree(1));

    // Act + Assert
    assertEquals(fits, p.roomFits(0, room));
  }

  @Test
  @DisplayName("Changing the arrays given doesn't change the problem")
  void copiesItsInput() {
    // Arrange
    int[] people = { 0 };
    int[][] availability = everyoneFree(1);
    Course course = new Course(1, 10, 0, people);
    TimetableProblem p = problem(List.of(course), availability);

    // Act
    people[0] = 5;
    availability[0][0] = 0;
    course.people()[0] = 7;

    // Assert
    assertArrayEquals(new int[] { 0 }, p.course(0).people());
    assertEquals(ALL, p.availability(0, 0));
  }

  @Test
  @DisplayName("Two courses are equal when their values are, people included")
  void courseEquality() {
    // Arrange
    Course a = new Course(2, 10, 0, new int[] { 0, 1 });

    // Assert
    assertEquals(a, new Course(2, 10, 0, new int[] { 0, 1 }));
    assertEquals(a.hashCode(), new Course(2, 10, 0, new int[] { 0, 1 }).hashCode());
    assertNotEquals(a, new Course(2, 10, 0, new int[] { 1, 0 }));
    assertTrue(a.toString().contains("[0, 1]"));
    assertFalse(a.equals(null));
  }

}
