package com.studymatch.scheduling;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.enums.RoomType;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Category;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Degree;
import com.studymatch.models.Room;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.models.UnavailableSlot;
import com.studymatch.models.WeeklySession;
import com.studymatch.repositories.AcademicYearRepository;
import com.studymatch.repositories.CategoryRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.EnrolmentRepository;
import com.studymatch.repositories.RoomRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;
import com.studymatch.repositories.UnavailableSlotRepository;
import com.studymatch.scheduling.TimetableMapper.ScheduledSession;

import jakarta.persistence.EntityManager;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class SolveTimetableIntegrationTest {

  // far in the future so it can't clash with real academic years
  private static final int YEAR = 2091;

  @Autowired
  private EntityManager entityManager;

  @Autowired
  private TimetableSolver solver;

  @Autowired
  private AcademicYearRepository academicYearRepository;

  @Autowired
  private CategoryRepository categoryRepository;

  @Autowired
  private DegreeRepository degreeRepository;

  @Autowired
  private TeacherRepository teacherRepository;

  @Autowired
  private SubjectRepository subjectRepository;

  @Autowired
  private SubjectEditionRepository subjectEditionRepository;

  @Autowired
  private RoomRepository roomRepository;

  @Autowired
  private UnavailableSlotRepository unavailableSlotRepository;

  @Autowired
  private EnrolmentRepository enrolmentRepository;

  private Long editionId;
  private Long awayTeacher;
  private List<Long> roomIds;

  @BeforeEach
  void setUp() {
    AcademicYear year = academicYearRepository.save(new AcademicYear(YEAR));
    Category category = categoryRepository.save(new Category("IT Schedule Category"));
    Degree degree = degreeRepository.save(new Degree("IT Schedule Degree", 3));
    Teacher a = teacherRepository.save(new Teacher("it.schedule.a@example.com", "it.schedule.a@studymatch.com",
        "Schedule Teacher A", "hash"));
    Teacher b = teacherRepository.save(new Teacher("it.schedule.b@example.com", "it.schedule.b@studymatch.com",
        "Schedule Teacher B", "hash"));
    awayTeacher = a.getNumber();

    // a 2-hour class and a 90-minute lab every week, for sections T1 (teacher A) and T2 (teacher B)
    Subject subject = new Subject("ITSCH", "IT Schedule Subject", 6, category);
    subject.addDegree(degree, 1, 1);
    subject.setWeeklySessions(List.of(new WeeklySession(120, RoomType.CLASSROOM), new WeeklySession(90, RoomType.LAB)));
    subject = subjectRepository.save(subject);
    SubjectEdition edition = new SubjectEdition(subject, year, Set.of(a, b));
    edition.addClassSection("T1");
    edition.addClassSection("T2");
    edition.assignTeacher("T1", a);
    edition.assignTeacher("T2", b);
    editionId = subjectEditionRepository.save(edition).getId();

    roomIds = List.of(
        roomRepository.save(new Room("IT-SCH-C1", "ITS", 0, RoomType.CLASSROOM, 40, "IT-SCH-C1")).getId(),
        roomRepository.save(new Room("IT-SCH-L1", "ITS", 0, RoomType.LAB, 30, "IT-SCH-L1")).getId());

    // teacher A can't teach on Monday mornings
    for (LocalTime t = LocalTime.of(8, 0); t.isBefore(LocalTime.of(13, 0)); t = t.plusMinutes(30)) {
      unavailableSlotRepository.save(new UnavailableSlot(a, year, DayOfWeek.MONDAY, t));
    }
    entityManager.flush();
    entityManager.clear();
  }

  @Test
  @DisplayName("A semester saved in the database gets a valid timetable that keeps every rule")
  void solvesFromTheDatabase() {
    // Arrange: everything read back the way the generate step will
    SubjectEdition edition = subjectEditionRepository.findById(editionId).orElseThrow();
    List<ClassSection> sections = new ArrayList<>(edition.getClassSections());
    Map<Long, Integer> students = new HashMap<>();
    for (ClassSection section : sections) {
      students.put(section.getId(), enrolmentRepository.findByClassSection(section).size());
    }
    List<Room> rooms = roomRepository.findAllById(roomIds);
    List<UnavailableSlot> unavailable = unavailableSlotRepository.findByTeacher_NumberAndAcademicYear(awayTeacher,
        edition.getAcademicYear());
    TimetableMapper mapper = TimetableMapper.map(1, rooms, sections, students, unavailable);

    // Act
    Timetable timetable = solver.solve(mapper.problem(), TimetableBudget.nodes(50_000), new Random(1)).orElseThrow();
    List<ScheduledSession> sessions = mapper.sessions(timetable);

    // Assert
    assertTrue(TimetableCost.isValid(mapper.problem(), timetable));
    assertEquals(4, sessions.size());
    Long sectionOfA = sections.stream().filter(s -> s.getTeacher().getNumber().equals(awayTeacher)).findFirst()
        .orElseThrow().getId();
    for (ScheduledSession s : sessions) {
      assertTrue(roomIds.contains(s.roomId()));
      assertFalse(s.start().isBefore(LocalTime.of(8, 0)));
      assertFalse(s.end().isAfter(LocalTime.of(20, 0)));
      if (s.sectionId().equals(sectionOfA) && s.day() == DayOfWeek.MONDAY) {
        assertFalse(s.start().isBefore(LocalTime.of(13, 0)), "teacher A is away on Monday mornings");
      }
    }
  }

}
