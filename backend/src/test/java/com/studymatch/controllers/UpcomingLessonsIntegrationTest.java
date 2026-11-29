package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.models.Absence;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Category;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Degree;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Lesson;
import com.studymatch.models.Student;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.repositories.AbsenceRepository;
import com.studymatch.repositories.AcademicYearRepository;
import com.studymatch.repositories.CategoryRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.EnrolmentRepository;
import com.studymatch.repositories.LessonRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;
import com.studymatch.services.LessonService;

// lessons around the real now: a published schedule (#347) stores them ahead, only the started ones count and
// only the upcoming ones without absences are ever deleted
@SpringBootTest
@ActiveProfiles("test")
@Transactional
class UpcomingLessonsIntegrationTest {

  @Autowired
  private LessonService lessonService;

  @Autowired
  private LessonRepository lessonRepository;

  @Autowired
  private AbsenceRepository absenceRepository;

  @Autowired
  private AcademicYearRepository academicYearRepository;

  @Autowired
  private CategoryRepository categoryRepository;

  @Autowired
  private DegreeRepository degreeRepository;

  @Autowired
  private SubjectRepository subjectRepository;

  @Autowired
  private SubjectEditionRepository subjectEditionRepository;

  @Autowired
  private TeacherRepository teacherRepository;

  @Autowired
  private StudentRepository studentRepository;

  @Autowired
  private EnrolmentRepository enrolmentRepository;

  private AcademicYear year;
  private ClassSection section;
  private Enrolment enrolment;
  private LocalDateTime now;

  @BeforeEach
  void setUp() {
    year = academicYearRepository.save(new AcademicYear(2093));
    Category category = categoryRepository.save(new Category("IT Upcoming Lessons Category"));
    Degree degree = degreeRepository.save(new Degree("IT Upcoming Lessons Degree", 3));
    Teacher teacher = teacherRepository.save(new Teacher("it.upcoming.t@example.com",
        "it.upcoming.t@studymatch.com", "Upcoming Teacher", "hash"));
    Subject subject = subjectRepository.save(new Subject("ITUL1", "IT Upcoming Lessons", 6, category));
    SubjectEdition edition = new SubjectEdition(subject, year, Set.of(teacher));
    edition.addClassSection("T1");
    section = subjectEditionRepository.save(edition).getClassSection("T1");
    Student student = studentRepository.save(new Student("it.upcoming.s@example.com", "Upcoming Student", "hash",
        degree, 1));
    enrolment = enrolmentRepository.save(new Enrolment(student, section));
    now = LocalDateTime.now().truncatedTo(ChronoUnit.MINUTES);
  }

  private Lesson lessonAt(LocalDateTime startsAt) {
    return lessonRepository.save(new Lesson(section, startsAt));
  }

  private List<LocalDateTime> starts() {
    return lessonRepository.findByClassSectionInAndStartsAtLessThanEqual(List.of(section), now.plusYears(1)).stream()
        .map(Lesson::getStartsAt)
        .sorted()
        .toList();
  }

  @Test
  @DisplayName("Attendance counts the lessons up to now, not the upcoming ones")
  void countsStartedLessons() {
    // Arrange
    lessonAt(now.minusDays(1));
    lessonAt(now.minusMinutes(1));
    lessonAt(now.plusMinutes(1));
    lessonAt(now.plusDays(1));

    // Act + Assert
    assertEquals(2, lessonService.countLessons(section));
    assertEquals(2, lessonService.listLessons(List.of(section)).size());
  }

  @Test
  @DisplayName("Deleting a range that started yesterday only takes the upcoming lessons in it")
  void deletesOnlyUpcoming() {
    // Arrange: one lesson before now, two after inside the range, one after the range
    lessonAt(now.minusHours(2));
    lessonAt(now.plusHours(2));
    lessonAt(now.plusDays(1));
    lessonAt(now.plusDays(3));

    // Act
    lessonService.deleteUpcomingLessons(year, now.minusDays(1), now.plusDays(2));

    // Assert
    assertEquals(List.of(now.minusHours(2), now.plusDays(3)), starts());
  }

  @Test
  @DisplayName("An upcoming lesson with an absence isn't deleted")
  void keepsLessonsWithAbsences() {
    // Arrange
    Lesson withAbsence = lessonAt(now.plusDays(1));
    absenceRepository.save(new Absence(withAbsence, enrolment, true));
    lessonAt(now.plusDays(1).plusHours(2));

    // Act
    lessonService.deleteUpcomingLessons(year, now, now.plusDays(2));

    // Assert
    assertEquals(List.of(now.plusDays(1)), starts());
  }

  @Test
  @DisplayName("Another year's lessons in the same range stay")
  void onlyThatYear() {
    // Arrange
    lessonAt(now.plusDays(1));
    AcademicYear other = academicYearRepository.save(new AcademicYear(2094));

    // Act
    lessonService.deleteUpcomingLessons(other, now, now.plusDays(2));

    // Assert
    assertEquals(List.of(now.plusDays(1)), starts());
  }

}
