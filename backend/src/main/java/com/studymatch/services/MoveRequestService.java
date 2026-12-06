package com.studymatch.services;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.ClassInSlotDTO;
import com.studymatch.dtos.MoveDecisionDTO;
import com.studymatch.dtos.MoveOptionDTO;
import com.studymatch.dtos.MoveRequestDTO;
import com.studymatch.dtos.UnavailableSlotDTO;
import com.studymatch.enums.MoveRequestStatus;
import com.studymatch.enums.NotificationTarget;
import com.studymatch.enums.NotificationType;
import com.studymatch.events.SchedulePublishedEvent;
import com.studymatch.events.SlotsMarkedEvent;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.MoveRequest;
import com.studymatch.models.Room;
import com.studymatch.models.Schedule;
import com.studymatch.models.ScheduleEntry;
import com.studymatch.models.Teacher;
import com.studymatch.models.UnavailableSlot;
import com.studymatch.repositories.MoveRequestRepository;
import com.studymatch.scheduling.MoveOptions;
import com.studymatch.scheduling.MoveOptions.Option;
import com.studymatch.scheduling.MoveOptions.Placement;
import com.studymatch.scheduling.TimetableMapper;
import com.studymatch.scheduling.TimetableMapper.CourseKey;

// Move a Class (#349): a published class on a slot its teacher just marked goes to Staff, who moves it or keeps it
@Service
public class MoveRequestService {

  public static final int MAX_OPTIONS = 3;

  private final MoveRequestRepository moveRequestRepository;
  private final AcademicYearService academicYearService;
  private final ScheduleService scheduleService;
  private final UnavailableSlotService unavailableSlotService;
  private final LessonService lessonService;
  private final RoomService roomService;
  private final EnrolmentService enrolmentService;
  private final DayOffService dayOffService;
  private final NotificationService notificationService;

  public MoveRequestService(MoveRequestRepository moveRequestRepository, AcademicYearService academicYearService,
      ScheduleService scheduleService, UnavailableSlotService unavailableSlotService, LessonService lessonService,
      RoomService roomService, EnrolmentService enrolmentService, DayOffService dayOffService,
      NotificationService notificationService) {
    this.moveRequestRepository = moveRequestRepository;
    this.academicYearService = academicYearService;
    this.scheduleService = scheduleService;
    this.unavailableSlotService = unavailableSlotService;
    this.lessonService = lessonService;
    this.roomService = roomService;
    this.enrolmentService = enrolmentService;
    this.dayOffService = dayOffService;
    this.notificationService = notificationService;
  }

  // the published classes the slots the teacher hasn't saved yet fall on, to confirm before saving
  @Transactional(readOnly = true)
  public List<ClassInSlotDTO> classesInSlots(Long teacherNumber, Collection<UnavailableSlotDTO> slots) {
    List<UnavailableSlotDTO> added = unavailableSlotService.notSavedYet(teacherNumber, slots);
    return academicYearService.findCurrent()
        .map(year -> hits(year, teacherNumber, added).stream()
            .map(hit -> ClassInSlotDTO.from(hit.schedule().getSemester(), hit.entry()))
            .toList())
        .orElse(List.of());
  }

  // the teacher's published classes this year, in both semesters, so the availability grid can show them (#662)
  @Transactional(readOnly = true)
  public List<ClassInSlotDTO> publishedClasses(Long teacherNumber) {
    return academicYearService.findCurrent()
        .map(year -> taught(year, teacherNumber).stream()
            .map(hit -> ClassInSlotDTO.from(hit.schedule().getSemester(), hit.entry()))
            .toList())
        .orElse(List.of());
  }

  // runs in the save's transaction: one request per class the new slots hit, unless one is open already
  @EventListener
  public void openRequests(SlotsMarkedEvent event) {
    Teacher teacher = event.teacher();
    for (Hit hit : hits(event.academicYear(), teacher.getNumber(), event.slots())) {
      ScheduleEntry entry = hit.entry();
      if (!moveRequestRepository.existsByClassSectionAndSessionAndStatus(entry.getClassSection(), entry.getSession(),
          MoveRequestStatus.OPEN)) {
        moveRequestRepository.save(new MoveRequest(hit.schedule(), entry, teacher));
      }
    }
  }

  // runs in the publish's transaction: a request whose session the new timetable took off the slots is outdated
  @EventListener
  public void recheckRequests(SchedulePublishedEvent event) {
    Optional<Schedule> published = scheduleService.findPublished(event.academicYear(), event.semester());
    List<UnavailableSlot> slots = unavailableSlotService.listOfYear(event.academicYear());
    for (MoveRequest request : moveRequestRepository.findOfSemester(event.academicYear(), event.semester(),
        MoveRequestStatus.OPEN)) {
      Optional<ScheduleEntry> entry = published.flatMap(schedule -> entryOf(schedule, request));
      Teacher teacher = entry.map(e -> e.getClassSection().getTeacher()).orElse(null);
      boolean stillHit = teacher != null && slots.stream()
          .anyMatch(slot -> slot.getTeacher().getNumber().equals(teacher.getNumber())
              && falls(slot.getDay(), slot.getStart(), entry.get()));
      if (stillHit) {
        request.movedTo(entry.get().getDay(), entry.get().getStart());
      } else {
        request.outdate();
      }
    }
  }

  @Transactional(readOnly = true)
  public List<MoveRequestDTO> listOpen(int startYear, int semester) {
    AcademicYear year = academicYearService.getAcademicYear(startYear);
    return moveRequestRepository.findOfSemester(year, semester, MoveRequestStatus.OPEN).stream()
        .map(MoveRequestDTO::from)
        .toList();
  }

  // empty when nothing fits: the request stays open until Staff sorts it out, for example with another teacher
  @Transactional(readOnly = true)
  public List<MoveOptionDTO> options(int startYear, int semester, Long requestId) {
    MoveRequest request = getOpen(startYear, semester, moveRequestRepository.findById(requestId));
    Map<Long, String> codes = new HashMap<>();
    roomService.listRooms().forEach(room -> codes.put(room.getId(), room.getCode()));
    Search search = search(request);
    return MoveOptions.find(search.mapper(), search.placed(), search.moved(), Integer.MAX_VALUE).stream()
        .filter(search::roomFree)
        .limit(MAX_OPTIONS)
        .map(o -> new MoveOptionDTO(o.day(), o.start(), o.end(), o.roomId(), codes.get(o.roomId()), o.penalty()))
        .toList();
  }

  // the year row is locked like publish does, so accepts and publishes go one at a time
  @Transactional
  public MoveRequestDTO accept(int startYear, int semester, Long requestId, MoveDecisionDTO decision) {
    academicYearService.getLockedAcademicYear(startYear);
    MoveRequest request = getOpen(startYear, semester, moveRequestRepository.findLockedById(requestId));
    Search search = search(request);
    Option option = MoveOptions.check(search.mapper(), search.placed(), search.moved(),
        new Placement(decision.roomId(), decision.day(), decision.start()))
        .filter(search::roomFree)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.MOVE_OPTION_INVALID));
    ScheduleEntry entry = search.entry();
    Room room = roomService.getRoom(option.roomId());
    DayOfWeek oldDay = entry.getDay();
    LocalTime oldStart = entry.getStart();
    entry.moveTo(room, option.day(), option.start(), option.end());
    AcademicYear year = request.getAcademicYear();
    lessonService.moveUpcoming(request.getClassSection(), oldDay, oldStart, entry,
        year.semesterStart(request.getSemester()), year.semesterEnd(request.getSemester()),
        dayOffService.datesWithoutClasses(year));
    request.accept();

    // the students as far as their preferences let it, the teacher who asked always (#458)
    Map<String, Object> params = Map.of(
        "subject", subjectOf(request), "classSection", request.getClassSection().getCode(),
        "day", option.day().name(), "start", option.start().toString(), "room", room.getCode());
    Long editionId = request.getClassSection().getSubjectEdition().getId();
    notificationService.notifyAll(enrolmentService.studentsOf(List.of(request.getClassSection())),
        NotificationType.CLASS_MOVED, NotificationTarget.SUBJECT_EDITION, editionId, params);
    notificationService.notifyAnyway(request.getTeacher(), NotificationType.CLASS_MOVED,
        NotificationTarget.SUBJECT_EDITION, editionId, params);
    return MoveRequestDTO.from(request);
  }

  @Transactional
  public MoveRequestDTO reject(int startYear, int semester, Long requestId) {
    MoveRequest request = getOpen(startYear, semester, moveRequestRepository.findLockedById(requestId));
    request.reject();
    notificationService.notify(request.getTeacher(), NotificationType.CLASS_MOVE_REJECTED,
        NotificationTarget.SUBJECT_EDITION, request.getClassSection().getSubjectEdition().getId(), Map.of(
        "subject", subjectOf(request), "classSection", request.getClassSection().getCode(),
        "day", request.getDay().name(), "start", request.getStart().toString()));
    return MoveRequestDTO.from(request);
  }

  private record Hit(Schedule schedule, ScheduleEntry entry) {
  }

  // classes without a teacher aren't in the solver's problem, so their rooms are checked apart
  private record Search(TimetableMapper mapper, Map<CourseKey, Placement> placed,
      CourseKey moved, ScheduleEntry entry, List<ScheduleEntry> withoutTeacher) {

    boolean roomFree(Option option) {
      return withoutTeacher.stream().noneMatch(other -> other.getRoom().getId().equals(option.roomId())
          && other.getDay().equals(option.day()) && other.getStart().isBefore(option.end())
          && option.start().isBefore(other.getEnd()));
    }

  }

  private Search search(MoveRequest request) {
    Schedule schedule = scheduleService.findPublished(request.getAcademicYear(), request.getSemester())
        .orElseThrow(() -> new StudyMatchException(ErrorCode.MOVE_OPTION_INVALID));
    // publishing again may have dropped the session, then there's nothing left to move
    ScheduleEntry entry = entryOf(schedule, request)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.MOVE_OPTION_INVALID));
    Map<CourseKey, Placement> placed = new HashMap<>();
    List<ScheduleEntry> withoutTeacher = new ArrayList<>();
    for (ScheduleEntry other : schedule.getEntries()) {
      if (other.getClassSection().getTeacher() == null) {
        withoutTeacher.add(other);
      }
      placed.put(new CourseKey(other.getClassSection().getId(), other.getSession()),
          new Placement(other.getRoom().getId(), other.getDay(), other.getStart()));
    }
    return new Search(scheduleService.mapperOfTaught(request.getAcademicYear(), request.getSemester()), placed,
        new CourseKey(request.getClassSection().getId(), request.getSession()), entry, withoutTeacher);
  }

  // the teacher's published classes the slots fall on, in both semesters
  private List<Hit> hits(AcademicYear year, Long teacherNumber, Collection<UnavailableSlotDTO> slots) {
    return taught(year, teacherNumber).stream()
        .filter(hit -> slots.stream().anyMatch(slot -> falls(slot.day(), slot.start(), hit.entry())))
        .toList();
  }

  // every class the teacher teaches in the year's published timetables, both semesters
  private List<Hit> taught(AcademicYear year, Long teacherNumber) {
    List<Hit> taught = new ArrayList<>();
    for (int semester = 1; semester <= 2; semester++) {
      scheduleService.findPublished(year, semester).ifPresent(schedule -> schedule.getEntries().stream()
          .filter(entry -> entry.getClassSection().getTeacher() != null
              && teacherNumber.equals(entry.getClassSection().getTeacher().getNumber()))
          .forEach(entry -> taught.add(new Hit(schedule, entry))));
    }
    return taught;
  }

  private static boolean falls(DayOfWeek day, LocalTime start, ScheduleEntry entry) {
    return day.equals(entry.getDay()) && !start.isBefore(entry.getStart()) && start.isBefore(entry.getEnd());
  }

  private static Optional<ScheduleEntry> entryOf(Schedule schedule, MoveRequest request) {
    return schedule.getEntries().stream()
        .filter(entry -> entry.getClassSection().getId().equals(request.getClassSection().getId())
            && entry.getSession() == request.getSession())
        .findFirst();
  }

  // a request of another year or semester is NOT_FOUND, like one that doesn't exist
  private static MoveRequest getOpen(int startYear, int semester, Optional<MoveRequest> found) {
    MoveRequest request = found
        .filter(r -> r.getAcademicYear().getStartYear() == startYear && r.getSemester() == semester)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
    if (request.getStatus() != MoveRequestStatus.OPEN) {
      throw new StudyMatchException(ErrorCode.MOVE_REQUEST_CLOSED);
    }
    return request;
  }

  private static String subjectOf(MoveRequest request) {
    return request.getClassSection().getSubjectEdition().getSubject().getName();
  }

}
