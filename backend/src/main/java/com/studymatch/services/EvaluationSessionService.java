package com.studymatch.services;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.AssignmentSessionsDTO;
import com.studymatch.dtos.CalendarEventDTO;
import com.studymatch.dtos.CalendarQueryDTO;
import com.studymatch.dtos.EditSessionRequestDTO;
import com.studymatch.dtos.EvaluationSessionDTO;
import com.studymatch.dtos.EvaluationSessionDTO.SessionStudentDTO;
import com.studymatch.dtos.LessonOverlapDTO;
import com.studymatch.dtos.MoveStudentRequestDTO;
import com.studymatch.dtos.PresentationPlanDTO;
import com.studymatch.dtos.PresentationPlanRequestDTO;
import com.studymatch.dtos.PresentationSlotDTO;
import com.studymatch.dtos.PresentationsRequestDTO;
import com.studymatch.dtos.SessionRequestDTO;
import com.studymatch.dtos.TimetableEvaluationDTO;
import com.studymatch.enums.NotificationTarget;
import com.studymatch.enums.NotificationType;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.Assignment;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Enrolment;
import com.studymatch.models.EvaluationSession;
import com.studymatch.models.Group;
import com.studymatch.models.Room;
import com.studymatch.models.Student;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.UnavailableSlot;
import com.studymatch.repositories.EvaluationSessionRepository;

// schedule evaluation sessions (#353), GR14. the controller checks the teacher teaches the edition
@Service
public class EvaluationSessionService {

  // the id a new session is checked with, ids start at 1
  private static final Long NEW = 0L;

  private final EvaluationSessionRepository evaluationSessionRepository;
  private final AssignmentService assignmentService;
  private final EnrolmentService enrolmentService;
  private final GroupService groupService;
  private final RoomService roomService;
  private final LessonService lessonService;
  private final NotificationService notificationService;
  private final UnavailableSlotService unavailableSlotService;

  public EvaluationSessionService(EvaluationSessionRepository evaluationSessionRepository,
      AssignmentService assignmentService, EnrolmentService enrolmentService, GroupService groupService,
      RoomService roomService, LessonService lessonService, NotificationService notificationService,
      UnavailableSlotService unavailableSlotService) {
    this.evaluationSessionRepository = evaluationSessionRepository;
    this.assignmentService = assignmentService;
    this.enrolmentService = enrolmentService;
    this.groupService = groupService;
    this.roomService = roomService;
    this.lessonService = lessonService;
    this.notificationService = notificationService;
    this.unavailableSlotService = unavailableSlotService;
  }

  // the calendar: a student's own sessions in the period
  @Transactional(readOnly = true)
  public List<CalendarEventDTO> calendarOfStudent(Long studentNumber, CalendarQueryDTO query) {
    return evaluationSessionRepository.findOfStudentBetween(studentNumber, query.start(), query.end()).stream()
        .map(CalendarEventDTO::from)
        .toList();
  }

  // the calendar: every session of the editions' assignments in the period, for their teachers
  @Transactional(readOnly = true)
  public List<CalendarEventDTO> calendarOfEditions(Collection<SubjectEdition> editions, CalendarQueryDTO query) {
    if (editions.isEmpty()) {
      return List.of();
    }
    return evaluationSessionRepository.findOfEditionsBetween(editions, query.start(), query.end()).stream()
        .map(CalendarEventDTO::from)
        .toList();
  }

  // the sessions by time, then room, and the students still without one
  @Transactional(readOnly = true)
  public AssignmentSessionsDTO listSessions(Long subjectEditionId, Long assignmentId) {
    Assignment assignment = assignmentService.getAssignment(subjectEditionId, assignmentId);
    return toDTO(sessionsOf(assignment), enrolmentsOf(subjectEditionId));
  }

  // the warning before saving: whose lessons the session would overlap. nothing is saved or locked
  @Transactional(readOnly = true)
  public List<LessonOverlapDTO> checkSessions(Long subjectEditionId, Long assignmentId, SessionRequestDTO request,
      Long teacherNumber) {
    Assignment assignment = assignmentService.getAssignment(subjectEditionId, assignmentId);
    LocalDateTime startsAt = request.date().atTime(request.start());
    LocalDateTime endsAt = request.date().atTime(request.end());
    checkWhen(startsAt, endsAt, teacherNumber);
    List<Student> students = pickStudents(assignment, enrolmentsOf(subjectEditionId), request);
    return lessonService.findOverlaps(numbersOf(students), startsAt, endsAt);
  }

  // one session per room at the same time, filled in student number order up to each room's capacity. a room
  // nobody is left for gets no session
  @Transactional
  public List<EvaluationSessionDTO> createSessions(Long subjectEditionId, Long assignmentId,
      SessionRequestDTO request, Long teacherNumber) {
    Assignment assignment = assignmentService.getLockedAssignment(subjectEditionId, assignmentId);
    LocalDateTime startsAt = request.date().atTime(request.start());
    LocalDateTime endsAt = request.date().atTime(request.end());
    checkWhen(startsAt, endsAt, teacherNumber);
    Map<Long, Enrolment> enrolments = enrolmentsOf(subjectEditionId);
    List<Student> students = pickStudents(assignment, enrolments, request);
    List<Room> rooms = roomService.bookRooms(request.roomIds());
    checkBooking(assignment, rooms, students, startsAt, endsAt);

    List<EvaluationSession> sessions = new ArrayList<>();
    int next = 0;
    for (Room room : rooms) {
      if (next == students.size()) {
        break;
      }
      int until = Math.min(next + room.getCapacity(), students.size());
      sessions.add(new EvaluationSession(assignment, startsAt, endsAt, room, students.subList(next, until)));
      next = until;
    }
    return scheduled(evaluationSessionRepository.saveAll(sessions), enrolments);
  }

  // generate presentation sessions (#355): the periods cut into slots, one group each in group number order. a slot
  // with something else in the room is skipped, and one the next group is busy for goes to the first group that
  // isn't. groups with a session already are left out. nothing is saved
  @Transactional(readOnly = true)
  public PresentationPlanDTO planPresentations(Long subjectEditionId, Long assignmentId,
      PresentationPlanRequestDTO request, Long teacherNumber) {
    Assignment assignment = assignmentService.getAssignment(subjectEditionId, assignmentId);
    List<Group> groups = groupService.publishedGroupsOf(assignment);
    Room room = roomService.getRoom(request.roomId());
    if (!room.isActive()) {
      throw new StudyMatchException(ErrorCode.ROOM_INACTIVE, Map.of("room", room.getCode()));
    }
    request.periods().forEach(period -> {
      LocalDateTime start = period.date().atTime(period.start());
      LocalDateTime end = period.date().atTime(period.end());
      EvaluationSession.checkTimes(start, end);
      // a period is cut into slots of any length, so only the day and the hours count
      EvaluationSession.checkHours(start, end, false);
    });
    Set<Long> scheduled = sessionsOf(assignment).stream()
        .flatMap(session -> session.getStudents().stream())
        .map(Student::getNumber)
        .collect(Collectors.toSet());
    List<Group> waiting = new ArrayList<>(groups.stream()
        .filter(group -> group.getMembers().stream().noneMatch(member -> scheduled.contains(member.getNumber())))
        .toList());
    checkFits(List.of(room), waiting.stream().mapToInt(group -> group.getMembers().size()).max().orElse(0));

    List<Slot> slots = cutSlots(request.periods(), request.minutes());
    if (slots.isEmpty() || waiting.isEmpty()) {
      return new PresentationPlanDTO(List.of(), waiting.stream().map(Group::getNumber).toList(), 0);
    }
    // slots are in period order, so the first starts first but overlapping periods can end the last one early
    LocalDateTime from = slots.getFirst().startsAt();
    LocalDateTime to = slots.stream().map(Slot::endsAt).max(Comparator.naturalOrder()).orElseThrow();
    List<EvaluationSession> clashing = evaluationSessionRepository.findClashing(room,
        numbersOf(waiting.stream().flatMap(group -> group.getMembers().stream()).toList()), from, to);
    List<Slot> busy = new ArrayList<>();
    clashing.stream()
        .filter(session -> session.getRoom().getId().equals(room.getId()))
        .forEach(session -> busy.add(new Slot(session.getStartsAt(), session.getEndsAt())));
    lessonService.listRoomLessons(room, from, to)
        .forEach(lesson -> busy.add(new Slot(lesson.getStartsAt(), lesson.getEndsAt())));
    // the teacher's "Can't teach" slots on the periods' days are skipped like a busy room (#657)
    List<UnavailableSlot> unavailable = unavailableSlotService.listCurrent(teacherNumber);
    request.periods().stream().map(PresentationPlanRequestDTO.Period::date).distinct()
        .forEach(date -> unavailable.stream()
            .filter(slot -> slot.getDay() == date.getDayOfWeek())
            .forEach(slot -> busy.add(new Slot(date.atTime(slot.getStart()),
                date.atTime(slot.getStart()).plusMinutes(UnavailableSlot.SLOT_MINUTES)))));

    Map<Long, String> classOf = classesOf(enrolmentsOf(subjectEditionId));
    List<PresentationSlotDTO> planned = new ArrayList<>();
    int skipped = 0;
    for (Slot slot : slots) {
      if (waiting.isEmpty()) {
        break;
      }
      Optional<Group> group = busy.stream().anyMatch(slot::overlaps) ? Optional.empty()
          : waiting.stream().filter(candidate -> isFree(candidate, slot, clashing)).findFirst();
      if (group.isEmpty()) {
        skipped++;
        continue;
      }
      waiting.remove(group.get());
      busy.add(slot);
      planned.add(new PresentationSlotDTO(group.get().getId(), group.get().getNumber(), slot.startsAt(),
          slot.endsAt(), group.get().getMembers().stream()
              .sorted(Comparator.comparing(Student::getNumber))
              .map(student -> SessionStudentDTO.from(student, classOf))
              .toList()));
    }
    return new PresentationPlanDTO(planned, waiting.stream().map(Group::getNumber).toList(), skipped);
  }

  // save the preview as the teacher left it: a session per group in the room, each checked like one made by hand.
  // one that fails saves none
  @Transactional
  public List<EvaluationSessionDTO> createPresentations(Long subjectEditionId, Long assignmentId,
      PresentationsRequestDTO request, Long teacherNumber) {
    Assignment assignment = assignmentService.getLockedAssignment(subjectEditionId, assignmentId);
    Map<Long, Group> groups = groupService.publishedGroupsOf(assignment).stream()
        .collect(Collectors.toMap(Group::getId, group -> group));
    Set<Long> seen = new HashSet<>();
    for (PresentationsRequestDTO.Slot slot : request.slots()) {
      Group group = groups.get(slot.groupId());
      if (group == null) {
        throw new StudyMatchException(ErrorCode.NOT_FOUND);
      }
      if (!seen.add(group.getId())) {
        throw new StudyMatchException(ErrorCode.GROUP_IN_TWO_SLOTS, Map.of("group", group.getNumber()));
      }
    }
    Room room = roomService.bookRooms(List.of(request.roomId())).getFirst();

    List<EvaluationSession> saved = new ArrayList<>();
    for (PresentationsRequestDTO.Slot slot : request.slots()) {
      LocalDateTime startsAt = slot.date().atTime(slot.start());
      LocalDateTime endsAt = slot.date().atTime(slot.end());
      EvaluationSession.checkTimes(startsAt, endsAt);
      // a slot cut from a period can end at any minute, but stays inside the teaching day
      EvaluationSession.checkHours(startsAt, endsAt, false);
      checkTeacherFree(teacherNumber, startsAt, endsAt);
      List<Student> students = groups.get(slot.groupId()).getMembers().stream()
          .sorted(Comparator.comparing(Student::getNumber))
          .toList();
      checkBooking(assignment, List.of(room), students, startsAt, endsAt);
      // saved one by one so the next slot's checks see it
      saved.add(evaluationSessionRepository.save(new EvaluationSession(assignment, startsAt, endsAt, room, students)));
    }
    saved.sort(Comparator.comparing(EvaluationSession::getStartsAt));
    return scheduled(saved, enrolmentsOf(subjectEditionId));
  }

  // back to back slots of minutes in each period by time, a piece too short at the end is dropped
  static List<Slot> cutSlots(List<PresentationPlanRequestDTO.Period> periods, int minutes) {
    List<Slot> slots = new ArrayList<>();
    periods.stream()
        .sorted(Comparator.comparing(PresentationPlanRequestDTO.Period::date)
            .thenComparing(PresentationPlanRequestDTO.Period::start))
        .forEach(period -> {
          LocalDateTime end = period.date().atTime(period.end());
          LocalDateTime start = period.date().atTime(period.start());
          while (!start.plusMinutes(minutes).isAfter(end)) {
            slots.add(new Slot(start, start.plusMinutes(minutes)));
            start = start.plusMinutes(minutes);
          }
        });
    return slots;
  }

  // one presentation's time, or something already in the room
  record Slot(LocalDateTime startsAt, LocalDateTime endsAt) {

    // touching ends don't clash, like sessions
    boolean overlaps(Slot other) {
      return startsAt.isBefore(other.endsAt) && endsAt.isAfter(other.startsAt);
    }

  }

  // none of its members is in another evaluation then
  private static boolean isFree(Group group, Slot slot, List<EvaluationSession> clashing) {
    Set<Long> members = group.getMembers().stream().map(Student::getNumber).collect(Collectors.toSet());
    return clashing.stream()
        .filter(session -> slot.overlaps(new Slot(session.getStartsAt(), session.getEndsAt())))
        .flatMap(session -> session.getStudents().stream())
        .noneMatch(student -> members.contains(student.getNumber()));
  }

  // a new time, room or students. who joins is told it's scheduled, who leaves that it's cancelled, and who stays
  // only hears about it when the time or the room changed
  @Transactional
  public EvaluationSessionDTO editSession(Long subjectEditionId, Long assignmentId, Long sessionId,
      EditSessionRequestDTO request, Long teacherNumber) {
    Assignment assignment = assignmentService.getLockedAssignment(subjectEditionId, assignmentId);
    EvaluationSession session = getSession(assignment, sessionId);
    checkNotStarted(session);
    LocalDateTime startsAt = request.date().atTime(request.start());
    LocalDateTime endsAt = request.date().atTime(request.end());
    // only a new time goes through the hours and availability again, so a 9:20 presentation slot can still change
    // room or students
    if (startsAt.equals(session.getStartsAt()) && endsAt.equals(session.getEndsAt())) {
      EvaluationSession.checkTimes(startsAt, endsAt);
    } else {
      checkWhen(startsAt, endsAt, teacherNumber);
    }
    Map<Long, Enrolment> enrolments = enrolmentsOf(subjectEditionId);
    List<Student> students = enrolled(enrolments, request.studentNumbers());
    if (students.isEmpty()) {
      throw new StudyMatchException(ErrorCode.SESSION_WITHOUT_STUDENTS);
    }
    Room room = roomService.bookRooms(List.of(request.roomId())).getFirst();
    checkFits(List.of(room), students.size());
    checkRoomFree(room, startsAt, endsAt, session.getId());
    checkStudentsFree(assignment, students, startsAt, endsAt, session.getId());

    boolean moved = !startsAt.equals(session.getStartsAt()) || !endsAt.equals(session.getEndsAt())
        || !room.getId().equals(session.getRoom().getId());
    Set<Student> before = new HashSet<>(session.getStudents());
    session.reschedule(startsAt, endsAt, room);
    session.replaceStudents(students);
    Set<Student> after = new HashSet<>(students);

    notify(difference(before, after), NotificationType.EVALUATION_SESSION_CANCELLED, session);
    notify(difference(after, before), NotificationType.EVALUATION_SESSION_SCHEDULED, session);
    if (moved) {
      before.retainAll(after);
      notify(before, NotificationType.EVALUATION_SESSION_CHANGED, session);
    }
    return EvaluationSessionDTO.from(session, classesOf(enrolments), LocalDateTime.now());
  }

  // move a student to another session of the assignment, or give one to a student who had none. a session
  // left empty is deleted
  @Transactional
  public AssignmentSessionsDTO moveStudent(Long subjectEditionId, Long assignmentId, Long studentNumber,
      MoveStudentRequestDTO request) {
    Assignment assignment = assignmentService.getLockedAssignment(subjectEditionId, assignmentId);
    Map<Long, Enrolment> enrolments = enrolmentsOf(subjectEditionId);
    Student student = enrolled(enrolments, List.of(studentNumber)).getFirst();
    List<EvaluationSession> sessions = sessionsOf(assignment);
    EvaluationSession target = sessions.stream()
        .filter(session -> session.getId().equals(request.sessionId()))
        .findFirst()
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
    EvaluationSession source = sessions.stream()
        .filter(session -> session.getStudents().contains(student))
        .findFirst()
        .orElse(null);
    if (target == source) {
      return toDTO(sessions, enrolments);
    }
    checkNotStarted(target);
    if (source != null) {
      checkNotStarted(source);
    }
    roomService.bookRooms(List.of(target.getRoom().getId()));
    checkFits(List.of(target.getRoom()), target.getStudents().size() + 1);
    checkStudentsFree(assignment, List.of(student), target.getStartsAt(), target.getEndsAt(),
        source == null ? NEW : source.getId());

    if (source != null) {
      source.removeStudent(student);
      if (source.getStudents().isEmpty()) {
        evaluationSessionRepository.delete(source);
        sessions.remove(source);
      }
    }
    target.addStudent(student);
    notify(List.of(student), source == null ? NotificationType.EVALUATION_SESSION_SCHEDULED
        : NotificationType.EVALUATION_SESSION_CHANGED, target);
    return toDTO(sessions, enrolments);
  }

  // its students are told it's cancelled and go back to having no session
  @Transactional
  public void deleteSession(Long subjectEditionId, Long assignmentId, Long sessionId) {
    Assignment assignment = assignmentService.getLockedAssignment(subjectEditionId, assignmentId);
    EvaluationSession session = getSession(assignment, sessionId);
    checkNotStarted(session);
    notify(session.getStudents(), NotificationType.EVALUATION_SESSION_CANCELLED, session);
    evaluationSessionRepository.delete(session);
  }

  private EvaluationSession getSession(Assignment assignment, Long sessionId) {
    return evaluationSessionRepository.findByIdAndAssignment(sessionId, assignment)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
  }

  private List<EvaluationSession> sessionsOf(Assignment assignment) {
    return new ArrayList<>(evaluationSessionRepository.findByAssignmentOrderByStartsAtAscRoom_CodeAsc(assignment));
  }

  // the edition's enrolments by student number, one select with the students and their classes
  private Map<Long, Enrolment> enrolmentsOf(Long subjectEditionId) {
    return enrolmentService.listEnrolments(subjectEditionId).stream()
        .collect(Collectors.toMap(enrolment -> enrolment.getStudent().getNumber(), enrolment -> enrolment));
  }

  private static Map<Long, String> classesOf(Map<Long, Enrolment> enrolments) {
    Map<Long, String> classOf = new HashMap<>();
    enrolments.forEach((number, enrolment) -> classOf.put(number, enrolment.getClassSection().getCode()));
    return classOf;
  }

  // every class, group and number asked for together, each student once, in student number order
  private List<Student> pickStudents(Assignment assignment, Map<Long, Enrolment> enrolments,
      SessionRequestDTO request) {
    Set<String> codes = assignment.getSubjectEdition().getClassSections().stream()
        .map(ClassSection::getCode)
        .collect(Collectors.toSet());
    request.classSections().stream()
        .filter(code -> !codes.contains(code))
        .findFirst()
        .ifPresent(code -> {
          throw new StudyMatchException(ErrorCode.NOT_FOUND);
        });
    Set<String> sections = Set.copyOf(request.classSections());
    Map<Long, Student> picked = new TreeMap<>();
    enrolments.values().stream()
        .filter(enrolment -> sections.contains(enrolment.getClassSection().getCode()))
        .forEach(enrolment -> picked.put(enrolment.getStudent().getNumber(), enrolment.getStudent()));
    List<Long> others = new ArrayList<>(request.studentNumbers());
    groupService.membersOf(assignment, request.groupIds()).forEach(member -> others.add(member.getNumber()));
    enrolled(enrolments, others).forEach(student -> picked.put(student.getNumber(), student));
    if (picked.isEmpty()) {
      throw new StudyMatchException(ErrorCode.SESSION_WITHOUT_STUDENTS);
    }
    return List.copyOf(picked.values());
  }

  // only the edition's students, in student number order, each once
  private static List<Student> enrolled(Map<Long, Enrolment> enrolments, Collection<Long> numbers) {
    return numbers.stream().distinct().sorted()
        .map(number -> {
          Enrolment enrolment = enrolments.get(number);
          if (enrolment == null) {
            throw new StudyMatchException(ErrorCode.STUDENT_NOT_ENROLLED, Map.of("number", number));
          }
          return enrolment.getStudent();
        })
        .toList();
  }

  // a session made by hand: a real time ahead, on the teaching week's grid, and not when the teacher can't teach
  private void checkWhen(LocalDateTime startsAt, LocalDateTime endsAt, Long teacherNumber) {
    EvaluationSession.checkTimes(startsAt, endsAt);
    EvaluationSession.checkHours(startsAt, endsAt, true);
    checkTeacherFree(teacherNumber, startsAt, endsAt);
  }

  // none of the teacher's "Can't teach" slots of this year falls inside the session (#657)
  private void checkTeacherFree(Long teacherNumber, LocalDateTime startsAt, LocalDateTime endsAt) {
    unavailableSlotService.listCurrent(teacherNumber).stream()
        .filter(slot -> slot.getDay() == startsAt.getDayOfWeek()
            && slot.getStart().isBefore(endsAt.toLocalTime())
            && slot.getStart().plusMinutes(UnavailableSlot.SLOT_MINUTES).isAfter(startsAt.toLocalTime()))
        .findFirst()
        .ifPresent(slot -> {
          throw new StudyMatchException(ErrorCode.TEACHER_UNAVAILABLE,
              Map.of("day", slot.getDay().name(), "start", slot.getStart().toString()));
        });
  }

  private static void checkNotStarted(EvaluationSession session) {
    if (session.hasStarted(LocalDateTime.now())) {
      throw new StudyMatchException(ErrorCode.SESSION_ALREADY_STARTED);
    }
  }

  // GR14 for a new session: the rooms hold everyone, nothing else is in them and nobody is busy then
  private void checkBooking(Assignment assignment, List<Room> rooms, List<Student> students, LocalDateTime startsAt,
      LocalDateTime endsAt) {
    checkFits(rooms, students.size());
    rooms.forEach(room -> checkRoomFree(room, startsAt, endsAt, NEW));
    checkStudentsFree(assignment, students, startsAt, endsAt, NEW);
  }

  // new sessions: their students are told
  private List<EvaluationSessionDTO> scheduled(List<EvaluationSession> saved, Map<Long, Enrolment> enrolments) {
    saved.forEach(session -> notify(session.getStudents(), NotificationType.EVALUATION_SESSION_SCHEDULED, session));
    Map<Long, String> classOf = classesOf(enrolments);
    LocalDateTime now = LocalDateTime.now();
    return saved.stream().map(session -> EvaluationSessionDTO.from(session, classOf, now)).toList();
  }

  // GR14: the rooms hold every student
  private static void checkFits(List<Room> rooms, int students) {
    int capacity = rooms.stream().mapToInt(Room::getCapacity).sum();
    if (students > capacity) {
      throw new StudyMatchException(ErrorCode.ROOM_TOO_SMALL, Map.of("capacity", capacity, "students", students));
    }
  }

  // GR14: no other session and no lesson in the room at that time
  private void checkRoomFree(Room room, LocalDateTime startsAt, LocalDateTime endsAt, Long except) {
    if (evaluationSessionRepository.roomTaken(room, startsAt, endsAt, except)
        || lessonService.isRoomTaken(room, startsAt, endsAt)) {
      throw new StudyMatchException(ErrorCode.ROOM_TAKEN, Map.of("room", room.getCode()));
    }
  }

  // GR14: one session per assignment, and never two evaluations at once
  private void checkStudentsFree(Assignment assignment, List<Student> students, LocalDateTime startsAt,
      LocalDateTime endsAt, Long except) {
    List<Long> busy = evaluationSessionRepository.findBusyStudents(assignment, startsAt, endsAt,
        numbersOf(students), except);
    if (!busy.isEmpty()) {
      throw new StudyMatchException(ErrorCode.STUDENT_IN_TWO_SESSIONS, Map.of("number", busy.getFirst()));
    }
  }

  private static List<Long> numbersOf(Collection<Student> students) {
    return students.stream().map(Student::getNumber).toList();
  }

  private static Set<Student> difference(Set<Student> from, Set<Student> minus) {
    Set<Student> left = new HashSet<>(from);
    left.removeAll(minus);
    return left;
  }

  // opens the subject, like a grade
  private void notify(Collection<Student> students, NotificationType type, EvaluationSession session) {
    if (students.isEmpty()) {
      return;
    }
    Assignment assignment = session.getAssignment();
    notificationService.notifyAll(students, type, NotificationTarget.SUBJECT_EDITION,
        assignment.getSubjectEdition().getId(),
        Map.of("assignment", assignment.getName(),
            "subject", assignment.getSubjectEdition().getSubject().getName(),
            "startsAt", session.getStartsAt().toString(),
            "endsAt", session.getEndsAt().toString(),
            "room", session.getRoom().getCode()));
  }

  // a room's week for View a Timetable, without the students
  @Transactional(readOnly = true)
  public List<TimetableEvaluationDTO> weekOfRoom(Room room, LocalDate monday) {
    return evaluationSessionRepository.findOfRoomBetween(room, monday.atStartOfDay(),
        monday.plusWeeks(1).atStartOfDay()).stream()
        .map(TimetableEvaluationDTO::from)
        .toList();
  }

  private static AssignmentSessionsDTO toDTO(List<EvaluationSession> sessions, Map<Long, Enrolment> enrolments) {
    Map<Long, String> classOf = classesOf(enrolments);
    LocalDateTime now = LocalDateTime.now();
    Set<Long> placed = sessions.stream()
        .flatMap(session -> session.getStudents().stream())
        .map(Student::getNumber)
        .collect(Collectors.toSet());
    List<SessionStudentDTO> without = enrolments.values().stream()
        .map(Enrolment::getStudent)
        .filter(student -> !placed.contains(student.getNumber()))
        .sorted(Comparator.comparing(Student::getNumber))
        .map(student -> SessionStudentDTO.from(student, classOf))
        .toList();
    return new AssignmentSessionsDTO(sessions.stream()
        .map(session -> EvaluationSessionDTO.from(session, classOf, now))
        .toList(), without);
  }

}
