package com.studymatch.scheduling;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.test.util.ReflectionTestUtils;

import com.studymatch.enums.RoomType;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Category;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Degree;
import com.studymatch.models.DegreeSubject;
import com.studymatch.models.Room;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.models.UnavailableSlot;
import com.studymatch.models.WeeklySession;
import com.studymatch.scheduling.TimetableMapper.CourseKey;
import com.studymatch.scheduling.TimetableMapper.ScheduledSession;
import com.studymatch.scheduling.TimetableMapper.StudentSet;

class TimetableMapperTest {

  private static final int ALL = (1 << TimetableMapper.SLOTS_PER_DAY) - 1;

  private Teacher teacher;
  private AcademicYear year;
  private ClassSection shared;
  private ClassSection secondSemester;
  private List<Room> rooms;

  private static <T> T withId(T entity, String field, Long id) {
    ReflectionTestUtils.setField(entity, field, id);
    return entity;
  }

  private ClassSection section(Subject subject, Long id) {
    SubjectEdition edition = new SubjectEdition(subject, year, Set.of(teacher));
    edition.addClassSection("T1");
    return withId(edition.assignTeacher("T1", teacher), "id", id);
  }

  @BeforeEach
  void setUp() {
    teacher = withId(new Teacher("t@example.com", "t@studymatch.com", "Teacher", "hash"), "number", 10L);
    year = new AcademicYear(2089);
    Degree computing = withId(new Degree("Computing", 3), "id", 1L);
    Degree management = withId(new Degree("Management", 3), "id", 2L);

    // statistics: 2nd year of both degrees in semester 1, a 2-hour class and a 90-minute lab
    Subject statistics = new Subject("STA", "Statistics", 6, new Category("Maths"));
    statistics.addDegree(computing, 2, 1);
    statistics.addDegree(management, 2, 1);
    statistics.setWeeklySessions(List.of(new WeeklySession(120, RoomType.CLASSROOM),
        new WeeklySession(90, RoomType.LAB)));
    // the set has no order, so the ids follow the degree
    for (DegreeSubject ds : statistics.getDegreeSubjects()) {
      withId(ds, "id", 100 + ds.getDegree().getId());
    }
    shared = section(statistics, 50L);

    // databases: semester 2 only
    Subject databases = new Subject("DB", "Databases", 6, new Category("Computing"));
    databases.addDegree(computing, 1, 2);
    databases.setWeeklySessions(List.of(new WeeklySession(60, RoomType.CLASSROOM)));
    withId(databases.getDegreeSubjects().iterator().next(), "id", 200L);
    secondSemester = section(databases, 60L);

    Room inactive = withId(new Room("C3", "C", 0, RoomType.CLASSROOM, 50, 0, 0, 1, 1), "id", 7L);
    ReflectionTestUtils.setField(inactive, "active", false);
    rooms = List.of(withId(new Room("C1", "C", 0, RoomType.CLASSROOM, 40, 0, 0, 1, 1), "id", 5L),
        withId(new Room("L1", "L", 0, RoomType.LAB, 30, 0, 0, 1, 1), "id", 6L), inactive);
  }

  private TimetableMapper map(List<UnavailableSlot> unavailable) {
    return TimetableMapper.map(1, rooms, List.of(secondSemester, shared), Map.of(50L, 35), unavailable);
  }

  @Test
  @DisplayName("Each weekly session of a section in the semester is one course; other semesters are left out")
  void coursesPerSession() {
    // Act
    TimetableMapper mapper = map(List.of());

    // Assert
    assertEquals(List.of(new CourseKey(50L, 0), new CourseKey(50L, 1)), mapper.courses());
  }

  @Test
  @DisplayName("A course is as many slots as its minutes, with its room type and the section's students")
  void courseValues() {
    // Act
    TimetableProblem problem = map(List.of()).problem();

    // Assert
    assertEquals(new TimetableProblem.Course(4, 35, RoomType.CLASSROOM.ordinal(), new int[] { 0, 1, 2 }),
        problem.course(0));
    assertEquals(3, problem.course(1).length());
    assertEquals(RoomType.LAB.ordinal(), problem.course(1).roomType());
  }

  @Test
  @DisplayName("A subject shared by two degrees blocks a student set in each of them")
  void sharedSubject() {
    // Act
    TimetableMapper mapper = map(List.of());

    // Assert: person 0 is the teacher, 1 and 2 the two student sets
    assertEquals(List.of(10L), mapper.teachers());
    assertEquals(List.of(new StudentSet(1L, 2, "T1"), new StudentSet(2L, 2, "T1")), mapper.studentSets());
    assertArrayEquals(new int[] { 0, 1, 2 }, mapper.problem().course(0).people());
  }

  @Test
  @DisplayName("Each class adds its teacher and then its student sets, so person p can be either")
  void peopleInClassOrder() {
    // Arrange: algebra, 1st year of computing in semester 1, taught by another teacher
    Teacher other = withId(new Teacher("o@example.com", "o@studymatch.com", "Other", "hash"), "number", 11L);
    Subject algebra = new Subject("ALG", "Algebra", 6, new Category("Maths"));
    Degree computing = shared.getSubjectEdition().getSubject().getDegreeSubjects().stream()
        .filter(ds -> ds.getDegree().getId() == 1L).findFirst().orElseThrow().getDegree();
    algebra.addDegree(computing, 1, 1);
    algebra.setWeeklySessions(List.of(new WeeklySession(60, RoomType.CLASSROOM)));
    withId(algebra.getDegreeSubjects().iterator().next(), "id", 300L);
    SubjectEdition edition = new SubjectEdition(algebra, year, Set.of(other));
    edition.addClassSection("T1");
    ClassSection second = withId(edition.assignTeacher("T1", other), "id", 70L);

    // Act
    TimetableMapper mapper = TimetableMapper.map(1, rooms, List.of(second, shared), Map.of(), List.of());

    // Assert: statistics (section 50) comes first, then algebra
    assertEquals(10L, mapper.person(0));
    assertEquals(new StudentSet(2L, 2, "T1"), mapper.person(2));
    assertEquals(11L, mapper.person(3));
    assertEquals(new StudentSet(1L, 1, "T1"), mapper.person(4));
  }

  @Test
  @DisplayName("Only active rooms can be used")
  void activeRooms() {
    // Act
    TimetableProblem problem = map(List.of()).problem();

    // Assert
    assertEquals(2, problem.roomCount());
    assertEquals(new TimetableProblem.Room(40, RoomType.CLASSROOM.ordinal()), problem.rooms().get(0));
  }

  @Test
  @DisplayName("A teacher is free all week except the slots they marked, first and last slot included")
  void availability() {
    // Arrange
    List<UnavailableSlot> unavailable = List.of(
        new UnavailableSlot(teacher, year, DayOfWeek.MONDAY, LocalTime.of(8, 0)),
        new UnavailableSlot(teacher, year, DayOfWeek.FRIDAY, LocalTime.of(19, 30)));

    // Act
    TimetableProblem problem = map(unavailable).problem();

    // Assert
    assertEquals(ALL & ~1, problem.availability(0, 0));
    assertEquals(ALL & ~(1 << 23), problem.availability(0, 4));
    assertEquals(ALL, problem.availability(0, 2));
    assertEquals(ALL, problem.availability(1, 0));
  }

  @Test
  @DisplayName("Unavailable slots of teachers with nothing to teach are ignored")
  void otherTeachers() {
    // Arrange
    Teacher other = withId(new Teacher("o@example.com", "o@studymatch.com", "Other", "hash"), "number", 11L);

    // Act
    TimetableProblem problem = map(List.of(new UnavailableSlot(other, year, DayOfWeek.MONDAY, LocalTime.of(8, 0))))
        .problem();

    // Assert
    assertEquals(ALL, problem.availability(0, 0));
  }

  @Test
  @DisplayName("A section of the semester without a teacher can't be scheduled")
  void sectionWithoutTeacher() {
    // Arrange
    SubjectEdition edition = new SubjectEdition(shared.getSubjectEdition().getSubject(), year, Set.of(teacher));
    edition.addClassSection("T2");
    ClassSection noTeacher = withId(edition.getClassSection("T2"), "id", 70L);

    // Act + Assert
    assertThrows(IllegalArgumentException.class,
        () -> TimetableMapper.map(1, rooms, List.of(noTeacher), Map.of(), List.of()));
  }

  @Test
  @DisplayName("The answer comes back as the room, day and times of each session")
  void sessions() {
    // Arrange: session 0 in room C1 on Tuesday from slot 3, session 1 in the lab on Friday from the last start
    TimetableMapper mapper = map(List.of());
    Timetable timetable = new Timetable(new int[] { 0, 1 }, new int[] { 24 + 3, 4 * 24 + 21 });

    // Act
    List<ScheduledSession> sessions = mapper.sessions(timetable);

    // Assert
    assertEquals(new ScheduledSession(50L, 0, 5L, DayOfWeek.TUESDAY, LocalTime.of(9, 30), LocalTime.of(11, 30)),
        sessions.get(0));
    assertEquals(new ScheduledSession(50L, 1, 6L, DayOfWeek.FRIDAY, LocalTime.of(18, 30), LocalTime.of(20, 0)),
        sessions.get(1));
  }

  @ParameterizedTest(name = "{0} -> slot {1}")
  @CsvSource({ "08:00, 0", "08:30, 1", "19:30, 23" })
  @DisplayName("Slots count half hours from 8:00")
  void slots(LocalTime time, int slot) {
    // Act + Assert
    assertEquals(slot, TimetableMapper.slotOf(time));
    assertEquals(time, TimetableMapper.timeOf(slot));
  }

}
