package com.studymatch.services;

import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;

import com.studymatch.dtos.CalendarEventDTO;
import com.studymatch.dtos.CalendarQueryDTO;
import com.studymatch.enums.CalendarEventType;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Student;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.User;

// the calendar (#357): a user's events in a period, the one place that says what's on someone's calendar, so the
// StudyRoom suggestions (#449) see exactly what the calendar shows
@Service
public class CalendarService {

  private final EnrolmentService enrolmentService;
  private final ClassSectionService classSectionService;
  private final SubjectEditionService subjectEditionService;
  private final LessonService lessonService;
  private final AssignmentService assignmentService;
  private final EvaluationSessionService evaluationSessionService;
  private final StudyRoomService studyRoomService;

  public CalendarService(EnrolmentService enrolmentService, ClassSectionService classSectionService,
      SubjectEditionService subjectEditionService, LessonService lessonService, AssignmentService assignmentService,
      EvaluationSessionService evaluationSessionService, StudyRoomService studyRoomService) {
    this.enrolmentService = enrolmentService;
    this.classSectionService = classSectionService;
    this.subjectEditionService = subjectEditionService;
    this.lessonService = lessonService;
    this.assignmentService = assignmentService;
    this.evaluationSessionService = evaluationSessionService;
    this.studyRoomService = studyRoomService;
  }

  // in no particular order, CalendarQueryDTO.arrange sorts and filters them for the page
  public List<CalendarEventDTO> eventsOf(User user, CalendarQueryDTO query) {
    return user instanceof Student student ? ofStudent(student, query) : ofTeacher(user, query);
  }

  // the student's class in every subject they're enrolled in, this year's and the ones before
  public List<CalendarEventDTO> ofStudent(Student student, CalendarQueryDTO query) {
    List<Enrolment> enrolments = enrolmentService.getEnrolments(student);
    List<CalendarEventDTO> events = new ArrayList<>();
    if (query.wants(CalendarEventType.LESSON)) {
      events.addAll(lessonService.calendarOf(enrolments.stream().map(Enrolment::getClassSection).toList(), query));
    }
    if (query.wants(CalendarEventType.ASSIGNMENT)) {
      events.addAll(assignmentService.calendarOf(enrolments.stream().map(Enrolment::getSubjectEdition).toList(),
          query));
    }
    if (query.wants(CalendarEventType.EVALUATION_SESSION)) {
      events.addAll(evaluationSessionService.calendarOfStudent(student.getNumber(), query));
    }
    if (query.wants(CalendarEventType.STUDY_ROOM)) {
      events.addAll(studyRoomService.calendarOf(student.getNumber(), query));
    }
    return events;
  }

  // lessons of the classes they teach; assignments and sessions of every edition they're a teacher of
  private List<CalendarEventDTO> ofTeacher(User teacher, CalendarQueryDTO query) {
    List<CalendarEventDTO> events = new ArrayList<>();
    if (query.wants(CalendarEventType.LESSON)) {
      List<ClassSection> sections = classSectionService.listTaughtBy(teacher.getNumber());
      events.addAll(lessonService.calendarOf(sections, query));
    }
    List<SubjectEdition> editions = subjectEditionService.findTaughtBy(teacher.getNumber());
    if (query.wants(CalendarEventType.ASSIGNMENT)) {
      events.addAll(assignmentService.calendarOf(editions, query));
    }
    if (query.wants(CalendarEventType.EVALUATION_SESSION)) {
      events.addAll(evaluationSessionService.calendarOfEditions(editions, query));
    }
    return events;
  }

}
