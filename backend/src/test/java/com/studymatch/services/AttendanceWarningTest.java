package com.studymatch.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.studymatch.dtos.AttendanceRequestDTO;
import com.studymatch.dtos.MyAttendanceDTO;
import com.studymatch.enums.NotificationTarget;
import com.studymatch.enums.NotificationType;
import com.studymatch.enums.StatuteType;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Lesson;
import com.studymatch.models.ModelTestData;
import com.studymatch.models.Student;
import com.studymatch.models.SubjectEdition;
import com.studymatch.repositories.EnrolmentRepository;

// attendance warning (#452): told once when a save takes the attendance past 75% or 70%, never with a statute
class AttendanceWarningTest {

  private static final LocalDateTime LESSON_START = LocalDateTime.of(2026, 11, 10, 9, 0);

  private EnrolmentRepository enrolmentRepository;
  private LessonService lessonService;
  private AbsenceService absenceService;
  private AcademicYearService academicYearService;
  private NotificationService notificationService;
  private EnrolmentService enrolmentService;

  private ClassSection classSection;
  private Enrolment ana;

  @BeforeEach
  void setUp() {
    enrolmentRepository = mock(EnrolmentRepository.class);
    lessonService = mock(LessonService.class);
    absenceService = mock(AbsenceService.class);
    SubjectEditionService subjectEditionService = mock(SubjectEditionService.class);
    academicYearService = mock(AcademicYearService.class);
    notificationService = mock(NotificationService.class);
    enrolmentService = new EnrolmentService(enrolmentRepository, lessonService, absenceService, subjectEditionService,
        academicYearService, notificationService);

    SubjectEdition edition = ModelTestData.subjectEdition();
    ReflectionTestUtils.setField(edition, "id", 7L);
    edition.addClassSection("T1");
    classSection = edition.getClassSection("T1");
    when(subjectEditionService.getLockedCurrentEdition(7L)).thenReturn(edition);
    when(lessonService.lessonStart(LESSON_START)).thenReturn(LESSON_START);
    when(lessonService.getOrCreateLesson(classSection, LESSON_START)).thenReturn(new Lesson(classSection, LESSON_START));

    Student student = ModelTestData.student("Ana");
    ReflectionTestUtils.setField(student, "number", 1001L);
    ana = new Enrolment(student, classSection);
    when(enrolmentRepository.findByClassSection(classSection)).thenReturn(List.of(ana));
  }

  // the lessons and unjustified absences before the save, then after it (the sheet reads the after ones again)
  private void attendance(long lessonsBefore, long absencesBefore, long lessonsAfter, long absencesAfter) {
    when(lessonService.countLessons(classSection)).thenReturn(lessonsBefore, lessonsAfter);
    when(absenceService.countUnjustifiedAbsences(ana)).thenReturn(absencesBefore, absencesAfter);
  }

  private void saveAnaAbsent() {
    enrolmentService.registerAttendance(7L, new AttendanceRequestDTO("T1", LESSON_START,
        List.of(new AttendanceRequestDTO.AbsentStudent(1001L, false))));
  }

  private void verifyTold(NotificationType type, int attendance) {
    verify(notificationService).notify(ana.getStudent(), type, NotificationTarget.SUBJECT_EDITION, 7L,
        Map.of("subject", "Test Subject", "attendance", attendance, "minimum", 70));
  }

  private void verifyNothingSent() {
    verify(notificationService, never()).notify(any(), any(), any(), any(), any());
  }

  @Test
  @DisplayName("Going from 80% to 72.7% warns, with the attendance rounded down and the minimum")
  void dropToWarningWarns() {
    // Arrange
    attendance(10, 2, 11, 3);

    // Act
    saveAnaAbsent();

    // Assert
    verifyTold(NotificationType.ATTENDANCE_WARNING, 72);
  }

  @Test
  @DisplayName("Exactly 75% is the warning level")
  void exactlyWarningLevelWarns() {
    // Arrange
    attendance(3, 0, 4, 1);

    // Act
    saveAnaAbsent();

    // Assert
    verifyTold(NotificationType.ATTENDANCE_WARNING, 75);
  }

  @Test
  @DisplayName("Exactly 70% is still the warning, not below the minimum")
  void exactlyMinimumOnlyWarns() {
    // Arrange
    attendance(9, 2, 10, 3);

    // Act
    saveAnaAbsent();

    // Assert
    verifyTold(NotificationType.ATTENDANCE_WARNING, 70);
  }

  @Test
  @DisplayName("Going from 75% to 60% sends below the minimum")
  void dropBelowMinimum() {
    // Arrange
    attendance(4, 1, 5, 2);

    // Act
    saveAnaAbsent();

    // Assert
    verifyTold(NotificationType.ATTENDANCE_BELOW_MINIMUM, 60);
  }

  @Test
  @DisplayName("Going from 100% to 66.7% in one save sends only below the minimum")
  void bothLinesSendOnlyBelowMinimum() {
    // Arrange
    attendance(2, 0, 3, 1);

    // Act
    saveAnaAbsent();

    // Assert
    verifyTold(NotificationType.ATTENDANCE_BELOW_MINIMUM, 66);
    verify(notificationService, never()).notify(any(), eq(NotificationType.ATTENDANCE_WARNING), any(), any(), any());
  }

  @Test
  @DisplayName("Missing the very first lesson is 0%, below the minimum")
  void firstLessonMissed() {
    // Arrange
    attendance(0, 0, 1, 1);

    // Act
    saveAnaAbsent();

    // Assert
    verifyTold(NotificationType.ATTENDANCE_BELOW_MINIMUM, 0);
  }

  @Test
  @DisplayName("Saving the same lesson again, already below the minimum, sends nothing")
  void sameLessonAgainSendsNothing() {
    // Arrange
    attendance(6, 2, 6, 2);

    // Act
    saveAnaAbsent();

    // Assert
    verifyNothingSent();
  }

  @Test
  @DisplayName("A correction that brings it back above sends nothing")
  void correctionUpSendsNothing() {
    // Arrange
    attendance(6, 2, 6, 1);

    // Act
    saveAnaAbsent();

    // Assert
    verifyNothingSent();
  }

  @Test
  @DisplayName("Staying above 75% sends nothing")
  void aboveWarningSendsNothing() {
    // Arrange
    attendance(9, 1, 10, 2);

    // Act
    saveAnaAbsent();

    // Assert
    verifyNothingSent();
  }

  @Test
  @DisplayName("A student with an active statute is never warned (GR7)")
  void statuteIsNeverWarned() {
    // Arrange
    ana.getStudent().assignStatute(StatuteType.WORKING_STUDENT, LocalDate.now());
    attendance(2, 0, 3, 1);

    // Act
    saveAnaAbsent();

    // Assert
    verifyNothingSent();
  }

  @Test
  @DisplayName("My attendance lists only this year's subjects, with the minimum and the warning level")
  void myAttendanceOfCurrentYear() {
    // Arrange
    AcademicYear current = ana.getSubjectEdition().getAcademicYear();
    SubjectEdition old = new SubjectEdition(ModelTestData.subject(), new AcademicYear(2025),
        ana.getSubjectEdition().getTeachers());
    old.addClassSection("T1");
    Enrolment lastYear = new Enrolment(ana.getStudent(), old.getClassSection("T1"));
    when(academicYearService.findCurrent()).thenReturn(Optional.of(current));
    when(enrolmentRepository.findByStudent_Number(1001L)).thenReturn(List.of(lastYear, ana));
    when(lessonService.countLessons(classSection)).thenReturn(4L);
    when(absenceService.countUnjustifiedAbsences(ana)).thenReturn(1L);

    // Act
    MyAttendanceDTO attendance = enrolmentService.getMyAttendance(ana.getStudent());

    // Assert
    assertEquals(70, attendance.minimum());
    assertEquals(75, attendance.warning());
    assertTrue(attendance.attendanceApplicable());
    assertEquals(1, attendance.subjects().size());
    assertEquals(7L, attendance.subjects().getFirst().subjectEditionId());
    assertEquals(75.0, attendance.subjects().getFirst().attendance());
  }

  @Test
  @DisplayName("My attendance with a statute has the subjects but no figures (GR7)")
  void myAttendanceWithStatute() {
    // Arrange
    ana.getStudent().assignStatute(StatuteType.WORKING_STUDENT, LocalDate.now());
    when(academicYearService.findCurrent()).thenReturn(Optional.of(ana.getSubjectEdition().getAcademicYear()));
    when(enrolmentRepository.findByStudent_Number(1001L)).thenReturn(List.of(ana));
    when(lessonService.countLessons(classSection)).thenReturn(4L);

    // Act
    MyAttendanceDTO attendance = enrolmentService.getMyAttendance(ana.getStudent());

    // Assert
    assertFalse(attendance.attendanceApplicable());
    assertNull(attendance.subjects().getFirst().attendance());
  }

  @Test
  @DisplayName("My attendance without a current year is empty")
  void myAttendanceWithoutYear() {
    // Arrange
    when(academicYearService.findCurrent()).thenReturn(Optional.empty());

    // Act
    MyAttendanceDTO attendance = enrolmentService.getMyAttendance(ana.getStudent());

    // Assert
    assertTrue(attendance.subjects().isEmpty());
  }

}
