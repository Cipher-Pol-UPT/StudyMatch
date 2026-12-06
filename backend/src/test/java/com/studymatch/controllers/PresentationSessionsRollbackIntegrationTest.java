package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Pageable;
import org.springframework.test.context.ActiveProfiles;

import com.studymatch.dtos.PresentationsRequestDTO;
import com.studymatch.enums.AssignmentType;
import com.studymatch.enums.RoomType;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Assignment;
import com.studymatch.models.Category;
import com.studymatch.models.Degree;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Group;
import com.studymatch.models.GroupingRule;
import com.studymatch.models.Lesson;
import com.studymatch.models.Room;
import com.studymatch.models.Student;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.Teacher;
import com.studymatch.repositories.AcademicYearRepository;
import com.studymatch.repositories.AssignmentRepository;
import com.studymatch.repositories.CategoryRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.EnrolmentRepository;
import com.studymatch.repositories.EvaluationSessionRepository;
import com.studymatch.repositories.GroupRepository;
import com.studymatch.repositories.LessonRepository;
import com.studymatch.repositories.NotificationRepository;
import com.studymatch.repositories.RoomRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.SubjectEditionRepository;
import com.studymatch.repositories.SubjectRepository;
import com.studymatch.repositories.TeacherRepository;
import com.studymatch.services.EvaluationSessionService;

// a save that fails halfway keeps nothing. real commits, so it cleans up after itself
@SpringBootTest
@ActiveProfiles("test")
class PresentationSessionsRollbackIntegrationTest {

  private static final LocalDate DAY = LocalDate.of(2088, 1, 15);

  @Autowired private EvaluationSessionService evaluationSessionService;
  @Autowired private EvaluationSessionRepository evaluationSessionRepository;
  @Autowired private NotificationRepository notificationRepository;
  @Autowired private TeacherRepository teacherRepository;
  @Autowired private DegreeRepository degreeRepository;
  @Autowired private CategoryRepository categoryRepository;
  @Autowired private SubjectRepository subjectRepository;
  @Autowired private AcademicYearRepository academicYearRepository;
  @Autowired private SubjectEditionRepository subjectEditionRepository;
  @Autowired private StudentRepository studentRepository;
  @Autowired private EnrolmentRepository enrolmentRepository;
  @Autowired private AssignmentRepository assignmentRepository;
  @Autowired private GroupRepository groupRepository;
  @Autowired private RoomRepository roomRepository;
  @Autowired private LessonRepository lessonRepository;

  private Teacher teacher;
  private Degree degree;
  private Category category;
  private Subject subject;
  private AcademicYear year;
  private SubjectEdition edition;
  private Assignment project;
  private Student ana;
  private Student rui;
  private Group first;
  private Group second;
  private Room room;
  private Lesson lesson;

  @BeforeEach
  void setUp() {
    teacher = teacherRepository.save(new Teacher("it.rollback.presentations@example.com",
        "it.rollback.presentations@studymatch.com", "IT Rollback Presentations", "hash"));
    degree = degreeRepository.save(new Degree("IT Rollback Presentations Degree", 3));
    category = categoryRepository.save(new Category("IT Rollback Presentations Category"));
    subject = subjectRepository.save(new Subject("ITRBPR1", "IT Rollback Presentations", 6, category));
    year = academicYearRepository.save(new AcademicYear(2087));
    SubjectEdition saved = new SubjectEdition(subject, year, Set.of(teacher));
    saved.addClassSection("T1");
    edition = subjectEditionRepository.save(saved);
    project = assignmentRepository.save(new Assignment(edition, "Project", AssignmentType.PROJECT, DAY,
        BigDecimal.ONE, new GroupingRule(2, 3, 4, false)));
    ana = studentRepository.save(new Student("it.rollback.presentations.ana@example.com", "IT Ana", "hash", degree,
        1));
    rui = studentRepository.save(new Student("it.rollback.presentations.rui@example.com", "IT Rui", "hash", degree,
        1));
    enrolmentRepository.save(new Enrolment(ana, edition.getClassSection("T1")));
    enrolmentRepository.save(new Enrolment(rui, edition.getClassSection("T1")));
    first = published(1, ana);
    second = published(2, rui);
    room = roomRepository.save(new Room("IT.RBPR.1", "IT RBPR", 0, RoomType.CLASSROOM, 30, "IT.RBPR.1"));
    lesson = lessonRepository.save(new Lesson(edition.getClassSection("T1"), DAY.atTime(9, 20), DAY.atTime(10, 0),
        room, 0));
  }

  private Group published(int number, Student member) {
    Group group = new Group(project, number);
    group.addMember(member);
    group.publish();
    return groupRepository.save(group);
  }

  @AfterEach
  void cleanUp() {
    evaluationSessionRepository.deleteAll(evaluationSessionRepository
        .findByAssignmentOrderByStartsAtAscRoom_CodeAsc(project));
    for (Student student : List.of(ana, rui)) {
      notificationRepository.deleteAll(notificationRepository
          .findByRecipientNumber(student.getNumber(), Pageable.unpaged()).getContent());
    }
    lessonRepository.delete(lesson);
    groupRepository.deleteAll(List.of(first, second));
    enrolmentRepository.deleteAll(enrolmentRepository.findBySubjectEditionId(edition.getId()));
    assignmentRepository.delete(project);
    subjectEditionRepository.delete(edition);
    studentRepository.deleteAll(List.of(ana, rui));
    roomRepository.delete(room);
    academicYearRepository.delete(year);
    subjectRepository.delete(subject);
    categoryRepository.delete(category);
    degreeRepository.delete(degree);
    teacherRepository.delete(teacher);
  }

  private static PresentationsRequestDTO.Slot slot(Group group, int hour, int minute) {
    LocalTime start = LocalTime.of(hour, minute);
    return new PresentationsRequestDTO.Slot(group.getId(), DAY, start, start.plusMinutes(20));
  }

  @Test
  @DisplayName("the second slot clashing with a lesson takes the first one back, and nobody is told")
  void failedSaveKeepsNothing() {
    // Arrange: 09:00 is free, 09:20 has the lesson
    PresentationsRequestDTO request = new PresentationsRequestDTO(room.getId(),
        List.of(slot(first, 9, 0), slot(second, 9, 20)));

    // Act
    StudyMatchException failed = assertThrows(StudyMatchException.class,
        () -> evaluationSessionService.createPresentations(edition.getId(), project.getId(), request,
            teacher.getNumber()));

    // Assert
    assertEquals(ErrorCode.ROOM_TAKEN, failed.getCode());
    assertTrue(evaluationSessionRepository.findByAssignmentOrderByStartsAtAscRoom_CodeAsc(project).isEmpty());
    assertTrue(notificationRepository.findByRecipientNumber(ana.getNumber(), Pageable.unpaged()).isEmpty());
  }

}
