package com.studymatch.controllers;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.studymatch.dtos.CalendarEventDTO;
import com.studymatch.dtos.CalendarQueryDTO;
import com.studymatch.dtos.CalendarSubscriptionDTO;
import com.studymatch.enums.CalendarEventType;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.ErrorCodes;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Student;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.User;
import com.studymatch.services.AcademicYearService;
import com.studymatch.services.AssignmentService;
import com.studymatch.services.ClassSectionService;
import com.studymatch.services.EnrolmentService;
import com.studymatch.services.EvaluationSessionService;
import com.studymatch.services.LessonService;
import com.studymatch.services.StudyRoomService;
import com.studymatch.services.SubjectEditionService;
import com.studymatch.services.UserService;
import com.studymatch.utils.ICalendarWriter;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/calendar")
@Tag(name = "Calendar", description = "Your lessons, assignment dates, evaluation sessions and StudyRooms (#357)")
public class CalendarController {

  // how far back the feed goes, enough for the app to still show last month
  private static final int FEED_WEEKS_BACK = 4;

  private final UserService userService;
  private final EnrolmentService enrolmentService;
  private final ClassSectionService classSectionService;
  private final SubjectEditionService subjectEditionService;
  private final LessonService lessonService;
  private final AssignmentService assignmentService;
  private final EvaluationSessionService evaluationSessionService;
  private final StudyRoomService studyRoomService;
  private final AcademicYearService academicYearService;
  private final String frontendUrl;

  public CalendarController(UserService userService, EnrolmentService enrolmentService,
      ClassSectionService classSectionService, SubjectEditionService subjectEditionService,
      LessonService lessonService, AssignmentService assignmentService,
      EvaluationSessionService evaluationSessionService, StudyRoomService studyRoomService,
      AcademicYearService academicYearService, @Value("${studymatch.frontend-url}") String frontendUrl) {
    this.userService = userService;
    this.enrolmentService = enrolmentService;
    this.classSectionService = classSectionService;
    this.subjectEditionService = subjectEditionService;
    this.lessonService = lessonService;
    this.assignmentService = assignmentService;
    this.evaluationSessionService = evaluationSessionService;
    this.studyRoomService = studyRoomService;
    this.academicYearService = academicYearService;
    this.frontendUrl = frontendUrl;
  }

  @GetMapping
  @PreAuthorize("hasAnyRole('STUDENT', 'TEACHER')")
  @Operation(summary = "Your events from one day to another, both included, up to 42 days. Students get their "
      + "classes' lessons, their subjects' assignment dates, their own evaluation sessions and the StudyRooms they "
      + "joined or host; teachers the lessons of the classes they teach and their editions' assignment dates and "
      + "evaluation sessions. Lessons from published schedules and the ones Staff made by hand, assignments as "
      + "all-day events")
  @ErrorCodes({ ErrorCode.CALENDAR_PERIOD_INVALID, ErrorCode.NOT_FOUND })
  public ResponseEntity<List<CalendarEventDTO>> getCalendar(
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @Parameter(description = "only these types, every type when left out") @RequestParam(required = false)
      Set<CalendarEventType> type,
      @Parameter(description = "only this subject edition, with the StudyRooms of its subject")
      @RequestParam(required = false) Long subjectEditionId,
      Authentication authentication) {
    CalendarQueryDTO query = CalendarQueryDTO.of(from, to, type, subjectEditionId);
    String subjectCode = subjectEditionId == null ? null : subjectEditionService.getSubjectCode(subjectEditionId);
    User user = userService.getByInstitutionalEmail(authentication.getName());
    List<CalendarEventDTO> events = user instanceof Student student ? ofStudent(student, query) : ofTeacher(user, query);
    return ResponseEntity.ok(query.arrange(events, subjectCode));
  }

  @GetMapping("/subscription")
  @PreAuthorize("hasAnyRole('STUDENT', 'TEACHER')")
  @Operation(summary = "Whether you have a link to subscribe to your calendar (#454). The link itself can't be shown "
      + "again, only a new one")
  public ResponseEntity<CalendarSubscriptionDTO> getSubscription(Authentication authentication) {
    User user = userService.getByInstitutionalEmail(authentication.getName());
    return ResponseEntity.ok(new CalendarSubscriptionDTO(user.hasCalendarLink(), null));
  }

  @PostMapping("/subscription")
  @PreAuthorize("hasAnyRole('STUDENT', 'TEACHER')")
  @Operation(summary = "A new private link to subscribe to your calendar in Google Calendar or Apple Calendar "
      + "(#454). It's only shown in this answer, and the old link stops working")
  public ResponseEntity<CalendarSubscriptionDTO> newSubscription(Authentication authentication) {
    User user = userService.getByInstitutionalEmail(authentication.getName());
    String token = userService.newCalendarToken(user);
    return ResponseEntity.ok(new CalendarSubscriptionDTO(true, frontendUrl + "/api/calendar/feed/" + token + ".ics"));
  }

  // what the calendar app asks for, so no login. a wrong or replaced link is a bare 404, the app shows no body
  @GetMapping(value = "/feed/{token}.ics", produces = "text/calendar;charset=UTF-8")
  @Operation(summary = "The calendar behind a subscription link (#454), as iCalendar: the same events as the "
      + "calendar from 4 weeks ago to the end of the semester. 404 with no body when the link is wrong or was "
      + "replaced")
  public ResponseEntity<String> getFeed(@PathVariable String token) {
    Optional<User> found = userService.findByCalendarToken(token);
    if (found.isEmpty()) {
      return ResponseEntity.notFound().build();
    }
    User user = found.get();
    LocalDate today = LocalDate.now();
    AcademicYear year = academicYearService.findCurrent()
        .orElseGet(() -> new AcademicYear(AcademicYear.startYearOf(today)));
    CalendarQueryDTO query = new CalendarQueryDTO(today.minusWeeks(FEED_WEEKS_BACK),
        year.restOfSemesterFrom(today), null, null);
    List<CalendarEventDTO> events = user instanceof Student student ? ofStudent(student, query) : ofTeacher(user, query);
    return ResponseEntity.ok(ICalendarWriter.write(query.arrange(events, null), LocalDateTime.now()));
  }

  // the student's class in every subject they're enrolled in, this year's and the ones before
  private List<CalendarEventDTO> ofStudent(Student student, CalendarQueryDTO query) {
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
