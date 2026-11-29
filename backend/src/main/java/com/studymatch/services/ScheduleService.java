package com.studymatch.services;

import java.security.SecureRandom;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Random;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import com.studymatch.dtos.ScheduleDTO;
import com.studymatch.dtos.ScheduleEntryDTO;
import com.studymatch.dtos.ScheduleGenerationDTO;
import com.studymatch.dtos.ScheduleProblemDTO;
import com.studymatch.dtos.StudentSetDTO;
import com.studymatch.enums.NotificationType;
import com.studymatch.enums.RoomType;
import com.studymatch.enums.ScheduleStatus;
import com.studymatch.events.SchedulePublishedEvent;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.ClassSection;
import com.studymatch.models.DegreeSubject;
import com.studymatch.models.Lesson;
import com.studymatch.models.Room;
import com.studymatch.models.Schedule;
import com.studymatch.models.ScheduleEntry;
import com.studymatch.models.Subject;
import com.studymatch.models.Teacher;
import com.studymatch.models.UnavailableSlot;
import com.studymatch.models.User;
import com.studymatch.models.WeeklySession;
import com.studymatch.repositories.ScheduleRepository;
import com.studymatch.scheduling.Timetable;
import com.studymatch.scheduling.TimetableBudget;
import com.studymatch.scheduling.TimetableChecks;
import com.studymatch.scheduling.TimetableCost;
import com.studymatch.scheduling.TimetableMapper;
import com.studymatch.scheduling.TimetableProblem;
import com.studymatch.scheduling.TimetableSolver;

import jakarta.annotation.PreDestroy;

// generate schedule (#345): checks a semester's inputs, runs the solver in the background and saves what it finds
// as the semester's draft. runs live in memory, a restart only loses one that was running. publish schedule (#347)
// turns the draft into lessons
@Service
public class ScheduleService {

  public static final int MAX_SECONDS = 600;

  private static final Logger log = LoggerFactory.getLogger(ScheduleService.class);

  private static final Comparator<ClassSection> SECTION_ORDER = Comparator
      .comparing((ClassSection s) -> s.getSubjectEdition().getSubject().getName())
      .thenComparing(ClassSection::getCode);

  // what the solver needs, read in one transaction so the search runs outside it
  private record Inputs(List<ClassSection> sections, List<Room> rooms, Map<Long, Integer> students,
      List<UnavailableSlot> unavailable) {
  }

  // mapper is null when the checklist isn't empty
  private record Readiness(Inputs inputs, List<ScheduleProblemDTO> problems, TimetableMapper mapper) {
  }

  private record SemesterKey(int startYear, int semester) {
  }

  private final ScheduleRepository scheduleRepository;
  private final AcademicYearService academicYearService;
  private final ClassSectionService classSectionService;
  private final RoomService roomService;
  private final UnavailableSlotService unavailableSlotService;
  private final EnrolmentService enrolmentService;
  private final LessonService lessonService;
  private final DayOffService dayOffService;
  private final NotificationService notificationService;
  private final TimetableSolver solver;
  private final TransactionTemplate transactionTemplate;
  private final ApplicationEventPublisher eventPublisher;
  private final int defaultSeconds;

  private final Random seeds = new SecureRandom();
  private final Map<SemesterKey, ScheduleGenerationDTO> generations = new ConcurrentHashMap<>();
  // only the current year's two semesters generate, one run each, so two threads never make a run wait
  private final ExecutorService executor = Executors.newFixedThreadPool(2,
      Thread.ofPlatform().name("schedule-", 0).factory());

  public ScheduleService(ScheduleRepository scheduleRepository, AcademicYearService academicYearService,
      ClassSectionService classSectionService, RoomService roomService,
      UnavailableSlotService unavailableSlotService, EnrolmentService enrolmentService, LessonService lessonService,
      DayOffService dayOffService, NotificationService notificationService, TimetableSolver solver,
      TransactionTemplate transactionTemplate, ApplicationEventPublisher eventPublisher,
      @Value("${studymatch.schedule-seconds}") int defaultSeconds) {
    this.scheduleRepository = scheduleRepository;
    this.academicYearService = academicYearService;
    this.classSectionService = classSectionService;
    this.roomService = roomService;
    this.unavailableSlotService = unavailableSlotService;
    this.enrolmentService = enrolmentService;
    this.lessonService = lessonService;
    this.dayOffService = dayOffService;
    this.notificationService = notificationService;
    this.solver = solver;
    this.transactionTemplate = transactionTemplate;
    this.eventPublisher = eventPublisher;
    this.defaultSeconds = defaultSeconds;
  }

  @PreDestroy
  void stop() {
    executor.shutdownNow();
  }

  // the checklist: empty means Generate can start
  @Transactional(readOnly = true)
  public List<ScheduleProblemDTO> check(int startYear, int semester) {
    return readiness(startYear, semester).problems();
  }

  // starts the solver and answers straight away, the run is then asked for by id
  public ScheduleGenerationDTO generate(int startYear, int semester, Integer seconds) {
    int limit = seconds == null ? defaultSeconds : seconds;
    if (limit < defaultSeconds || limit > MAX_SECONDS) {
      throw new StudyMatchException(ErrorCode.INVALID_SCHEDULE_SECONDS,
          Map.of("min", defaultSeconds, "max", MAX_SECONDS));
    }
    SemesterKey key = new SemesterKey(startYear, semester);
    refuseIfRunning(generations.get(key));
    Readiness readiness = transactionTemplate.execute(status -> readiness(startYear, semester));
    if (!readiness.problems().isEmpty()) {
      throw new StudyMatchException(ErrorCode.SCHEDULE_NOT_READY, Map.of("problems", readiness.problems()));
    }

    ScheduleGenerationDTO started = ScheduleGenerationDTO.running(startYear, semester, limit, LocalDateTime.now());
    // checked again in compute, so two requests at once can't both start
    generations.compute(key, (k, current) -> {
      refuseIfRunning(current);
      return started;
    });
    long seed = seeds.nextLong();
    executor.execute(() -> generations.put(key, run(started, readiness, seed)));
    return started;
  }

  // the semester's latest run, so the page finds it again after leaving
  public ScheduleGenerationDTO latestGeneration(int startYear, int semester) {
    ScheduleGenerationDTO generation = generations.get(new SemesterKey(startYear, semester));
    if (generation == null) {
      throw new StudyMatchException(ErrorCode.NOT_FOUND);
    }
    return generation;
  }

  // a run replaced by a newer one of the same semester is gone
  public ScheduleGenerationDTO getGeneration(int startYear, int semester, UUID id) {
    ScheduleGenerationDTO generation = latestGeneration(startYear, semester);
    if (!generation.id().equals(id)) {
      throw new StudyMatchException(ErrorCode.NOT_FOUND);
    }
    return generation;
  }

  @Transactional(readOnly = true)
  public ScheduleDTO getSchedule(int startYear, int semester, ScheduleStatus status) {
    AcademicYear year = getYear(startYear, semester);
    Schedule schedule = scheduleRepository.findByAcademicYearAndSemesterAndStatus(year, semester, status)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
    // the year's classes and the rooms read once, not one select per entry
    Map<Long, ClassSection> sections = byId(classSectionService.listOfYear(year), ClassSection::getId);
    Map<Long, Room> rooms = byId(roomService.listRooms(), Room::getId);
    List<ScheduleEntryDTO> entries = schedule.getEntries().stream()
        .map(e -> entry(e, sections.get(e.getClassSection().getId()), rooms.get(e.getRoom().getId()), semester))
        .sorted(Comparator.comparing(ScheduleEntryDTO::day).thenComparing(ScheduleEntryDTO::start)
            .thenComparing(ScheduleEntryDTO::room))
        .toList();
    return new ScheduleDTO(schedule.getId(), startYear, semester, schedule.getStatus(), schedule.getDays(),
        schedule.getGaps(), schedule.getSeconds(), schedule.getGeneratedAt(), entries);
  }

  // publish schedule (#347): the draft replaces the published timetable, the semester's upcoming lessons are made
  // again from it and whoever's class changed is told. started lessons and the ones made for attendance stay
  @Transactional
  public void publish(int startYear, int semester) {
    requireSemester(semester);
    AcademicYear year = academicYearService.getLockedAcademicYear(startYear);
    if (!academicYearService.isCurrent(year)) {
      throw new StudyMatchException(ErrorCode.ACADEMIC_YEAR_NOT_CURRENT);
    }
    Schedule draft = scheduleRepository.findByAcademicYearAndSemesterAndStatus(year, semester, ScheduleStatus.DRAFT)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NO_DRAFT_SCHEDULE));
    Optional<Schedule> published = scheduleRepository.findByAcademicYearAndSemesterAndStatus(year, semester,
        ScheduleStatus.PUBLISHED);
    // worked out before the old one is deleted
    Set<Long> changed = changedSections(published, draft);
    published.ifPresent(old -> {
      scheduleRepository.delete(old);
      scheduleRepository.flush();
    });
    draft.publish();

    LocalDate first = year.semesterStart(semester);
    LocalDate last = year.semesterEnd(semester);
    lessonService.deleteUpcomingLessons(year, first.atStartOfDay(), last.plusDays(1).atStartOfDay());
    lessonService.createLessons(lessons(draft, first, last, dayOffService.datesWithoutClasses(year)));
    notifyChanged(year, semester, changed);
    eventPublisher.publishEvent(new SchedulePublishedEvent(year, semester));
  }

  public Optional<Schedule> findPublished(AcademicYear year, int semester) {
    return scheduleRepository.findByAcademicYearAndSemesterAndStatus(year, semester, ScheduleStatus.PUBLISHED);
  }

  // the semester as the solver sees it, the classes that have a teacher (#349)
  public TimetableMapper mapperOfTaught(AcademicYear year, int semester) {
    Inputs inputs = load(year, semester);
    List<ClassSection> taught = inputs.sections().stream().filter(s -> s.getTeacher() != null).toList();
    return TimetableMapper.map(semester, inputs.rooms(), taught, inputs.students(), inputs.unavailable());
  }

  // one lesson per session on its weekday of every week, skipping days off. only from now on, the past stays
  private static List<Lesson> lessons(Schedule schedule, LocalDate first, LocalDate last, Set<LocalDate> daysOff) {
    Map<DayOfWeek, List<ScheduleEntry>> byDay = schedule.getEntries().stream()
        .collect(Collectors.groupingBy(ScheduleEntry::getDay));
    LocalDateTime now = LocalDateTime.now();
    List<Lesson> lessons = new ArrayList<>();
    for (LocalDate date = first; !date.isAfter(last); date = date.plusDays(1)) {
      if (daysOff.contains(date)) {
        continue;
      }
      for (ScheduleEntry entry : byDay.getOrDefault(date.getDayOfWeek(), List.of())) {
        LocalDateTime startsAt = date.atTime(entry.getStart());
        if (!startsAt.isBefore(now)) {
          lessons.add(new Lesson(entry.getClassSection(), startsAt, date.atTime(entry.getEnd()), entry.getRoom(),
              entry.getSession()));
        }
      }
    }
    return lessons;
  }

  // classes whose sessions moved, got another room, or are only in one of the two. all of them on a first publish
  private static Set<Long> changedSections(Optional<Schedule> published, Schedule draft) {
    Map<Long, Set<List<Object>>> before = published.map(ScheduleService::sessionsBySection).orElse(Map.of());
    Map<Long, Set<List<Object>>> after = sessionsBySection(draft);
    Set<Long> sections = new HashSet<>(before.keySet());
    sections.addAll(after.keySet());
    sections.removeIf(id -> Objects.equals(before.get(id), after.get(id)));
    return sections;
  }

  private static Map<Long, Set<List<Object>>> sessionsBySection(Schedule schedule) {
    return schedule.getEntries().stream().collect(Collectors.groupingBy(e -> e.getClassSection().getId(),
        Collectors.mapping(e -> List.<Object>of(e.getSession(), e.getRoom().getId(), e.getDay(), e.getStart(),
            e.getEnd()), Collectors.toSet())));
  }

  // the teachers and students of those classes, once each
  private void notifyChanged(AcademicYear year, int semester, Set<Long> changed) {
    if (changed.isEmpty()) {
      return;
    }
    List<ClassSection> sections = classSectionService.listOfYear(year).stream()
        .filter(s -> changed.contains(s.getId()))
        .toList();
    Set<User> recipients = new HashSet<>(enrolmentService.studentsOf(sections));
    sections.stream().map(ClassSection::getTeacher).filter(Objects::nonNull).forEach(recipients::add);
    notificationService.notifyAll(recipients, NotificationType.SCHEDULE_PUBLISHED, null, null,
        Map.of("startYear", year.getStartYear(), "semester", semester));
  }

  // checked in this order: the semester exists, is the current year's and has dates, has classes, then the
  // checklist. the counts only run once the inputs are complete, the mapper refuses a class without a teacher
  private Readiness readiness(int startYear, int semester) {
    AcademicYear year = getYear(startYear, semester);
    if (!academicYearService.isCurrent(year)) {
      throw new StudyMatchException(ErrorCode.ACADEMIC_YEAR_NOT_CURRENT);
    }
    if (!year.hasSemesters()) {
      throw new StudyMatchException(ErrorCode.SEMESTER_DATES_MISSING);
    }
    Inputs inputs = load(year, semester);
    if (inputs.sections().isEmpty()) {
      throw new StudyMatchException(ErrorCode.NOTHING_TO_SCHEDULE);
    }
    List<ScheduleProblemDTO> problems = inputProblems(inputs);
    if (!problems.isEmpty()) {
      return new Readiness(inputs, problems, null);
    }
    TimetableMapper mapper = TimetableMapper.map(semester, inputs.rooms(), inputs.sections(), inputs.students(),
        inputs.unavailable());
    problems = countProblems(mapper, inputs);
    return new Readiness(inputs, problems, problems.isEmpty() ? mapper : null);
  }

  private AcademicYear getYear(int startYear, int semester) {
    requireSemester(semester);
    return academicYearService.getAcademicYear(startYear);
  }

  private static void requireSemester(int semester) {
    if (semester != 1 && semester != 2) {
      throw new StudyMatchException(ErrorCode.NOT_FOUND);
    }
  }

  // the classes of subjects some degree has in this semester
  private Inputs load(AcademicYear year, int semester) {
    List<ClassSection> sections = classSectionService.listOfYear(year).stream()
        .filter(s -> s.getSubjectEdition().getSubject().getDegreeSubjects().stream()
            .anyMatch(ds -> ds.getSemester() == semester))
        .sorted(SECTION_ORDER)
        .toList();
    return new Inputs(sections, roomService.listRooms(), enrolmentService.countByClassSection(year),
        unavailableSlotService.listOfYear(year));
  }

  // what Staff has to fill in: weekly plans, teachers, a room of every type the plans use
  private static List<ScheduleProblemDTO> inputProblems(Inputs inputs) {
    List<ScheduleProblemDTO> problems = new ArrayList<>();
    Set<Long> subjects = new HashSet<>();
    for (ClassSection section : inputs.sections()) {
      Subject subject = section.getSubjectEdition().getSubject();
      if (subject.getWeeklySessions().isEmpty() && subjects.add(subject.getId())) {
        problems.add(new ScheduleProblemDTO(ErrorCode.SUBJECT_WITHOUT_WEEKLY_PLAN,
            Map.of("subjectId", subject.getId(), "subject", subject.getName())));
      }
    }
    for (ClassSection section : inputs.sections()) {
      if (section.getTeacher() == null) {
        problems.add(new ScheduleProblemDTO(ErrorCode.SECTION_WITHOUT_TEACHER, sectionParams(section)));
      }
    }
    Set<RoomType> types = inputs.rooms().stream().filter(Room::isActive).map(Room::getType)
        .collect(Collectors.toSet());
    inputs.sections().stream()
        .flatMap(s -> s.getSubjectEdition().getSubject().getWeeklySessions().stream())
        .map(WeeklySession::getRoomType)
        .filter(type -> !types.contains(type))
        .distinct()
        .sorted()
        .forEach(type -> problems.add(new ScheduleProblemDTO(ErrorCode.NO_ROOM_OF_TYPE, Map.of("roomType", type))));
    return problems;
  }

  // what the counts prove can't fit, so the solver isn't left to time out on it
  private static List<ScheduleProblemDTO> countProblems(TimetableMapper mapper, Inputs inputs) {
    TimetableProblem problem = mapper.problem();
    Map<Long, ClassSection> sections = byId(inputs.sections(), ClassSection::getId);
    List<ScheduleProblemDTO> problems = new ArrayList<>();

    // one line per class and room type, a class with two lab sessions needs the same lab twice
    Set<List<Object>> seen = new HashSet<>();
    for (int c : TimetableChecks.withoutRoom(problem)) {
      ClassSection section = sections.get(mapper.courses().get(c).sectionId());
      RoomType type = RoomType.values()[problem.course(c).roomType()];
      if (seen.add(List.of(section.getId(), type))) {
        Map<String, Object> params = new HashMap<>(sectionParams(section));
        params.put("roomType", type);
        params.put("students", problem.course(c).students());
        problems.add(new ScheduleProblemDTO(ErrorCode.NO_ROOM_BIG_ENOUGH, params));
      }
    }

    for (TimetableChecks.Shortfall shortfall : TimetableChecks.busyPeople(problem)) {
      Map<String, Object> params = personParams(mapper, shortfall.index(), inputs.sections());
      params.putAll(minutes(shortfall));
      problems.add(new ScheduleProblemDTO(ErrorCode.NOT_ENOUGH_FREE_SLOTS, params));
    }

    for (TimetableChecks.Shortfall shortfall : TimetableChecks.fullRoomTypes(problem, RoomType.values().length)) {
      Map<String, Object> params = new HashMap<>(minutes(shortfall));
      params.put("roomType", RoomType.values()[shortfall.index()]);
      problems.add(new ScheduleProblemDTO(ErrorCode.NOT_ENOUGH_ROOM_SLOTS, params));
    }
    return problems;
  }

  private static Map<String, Object> sectionParams(ClassSection section) {
    return Map.of("subjectEditionId", section.getSubjectEdition().getId(),
        "subject", section.getSubjectEdition().getSubject().getName(), "classSection", section.getCode());
  }

  // a teacher by number and name, or a student set by degree, curricular year and class
  private static Map<String, Object> personParams(TimetableMapper mapper, int person, List<ClassSection> sections) {
    Map<String, Object> params = new HashMap<>();
    if (!(mapper.person(person) instanceof TimetableMapper.StudentSet set)) {
      Long number = (Long) mapper.person(person);
      params.put("teacherNumber", number);
      sections.stream().map(ClassSection::getTeacher).filter(t -> t.getNumber().equals(number)).findFirst()
          .ifPresent(t -> params.put("teacher", t.getName()));
      return params;
    }
    params.put("degreeId", set.degreeId());
    sections.stream().flatMap(s -> s.getSubjectEdition().getSubject().getDegreeSubjects().stream())
        .map(DegreeSubject::getDegree).filter(d -> d.getId().equals(set.degreeId())).findFirst()
        .ifPresent(d -> params.put("degree", d.getName()));
    params.put("curricularYear", set.curricularYear());
    params.put("classSection", set.sectionCode());
    return params;
  }

  private static Map<String, Object> minutes(TimetableChecks.Shortfall shortfall) {
    return Map.of("neededMinutes", shortfall.needed() * WeeklySession.SLOT_MINUTES,
        "freeMinutes", shortfall.free() * WeeklySession.SLOT_MINUTES);
  }

  // in a pool thread: whatever goes wrong ends the run as FAILED, never stuck as RUNNING
  private ScheduleGenerationDTO run(ScheduleGenerationDTO started, Readiness readiness, long seed) {
    try {
      TimetableProblem problem = readiness.mapper().problem();
      Optional<Timetable> timetable = solver.solve(problem,
          TimetableBudget.time(Duration.ofSeconds(started.seconds())), new Random(seed));
      if (timetable.isEmpty()) {
        Integer next = started.seconds() >= MAX_SECONDS ? null : Math.min(started.seconds() * 2, MAX_SECONDS);
        return started.failed(ErrorCode.NO_SCHEDULE_IN_TIME, next, LocalDateTime.now());
      }
      transactionTemplate.executeWithoutResult(status -> saveDraft(started, readiness, timetable.get()));
      return started.done(LocalDateTime.now());
    } catch (RuntimeException e) {
      log.error("schedule generation {} failed", started.id(), e);
      return started.failed(ErrorCode.SCHEDULE_GENERATION_FAILED, null, LocalDateTime.now());
    }
  }

  // the old draft goes first, flushed so the new one doesn't hit the one-draft-per-semester constraint.
  // the published schedule stays
  private void saveDraft(ScheduleGenerationDTO run, Readiness readiness, Timetable timetable) {
    AcademicYear year = academicYearService.getAcademicYear(run.startYear());
    scheduleRepository.findByAcademicYearAndSemesterAndStatus(year, run.semester(), ScheduleStatus.DRAFT)
        .ifPresent(old -> {
          scheduleRepository.delete(old);
          scheduleRepository.flush();
        });
    Map<Long, ClassSection> sections = byId(readiness.inputs().sections(), ClassSection::getId);
    Map<Long, Room> rooms = byId(readiness.inputs().rooms(), Room::getId);
    TimetableMapper mapper = readiness.mapper();
    List<ScheduleEntry> entries = mapper.sessions(timetable).stream()
        .map(s -> new ScheduleEntry(sections.get(s.sectionId()), s.session(), rooms.get(s.roomId()), s.day(),
            s.start(), s.end()))
        .toList();
    TimetableCost.Penalty penalty = TimetableCost.penalty(mapper.problem(), timetable);
    scheduleRepository.save(new Schedule(year, run.semester(), penalty.days(), penalty.gaps(), run.seconds(),
        LocalDateTime.now(), entries));
  }

  private static ScheduleEntryDTO entry(ScheduleEntry entry, ClassSection section, Room room, int semester) {
    Subject subject = section.getSubjectEdition().getSubject();
    Teacher teacher = section.getTeacher();
    List<StudentSetDTO> studentSets = subject.getDegreeSubjects().stream()
        .filter(ds -> ds.getSemester() == semester)
        .map(ds -> new StudentSetDTO(ds.getDegree().getId(), ds.getDegree().getName(), ds.getCurricularYear(),
            section.getCode()))
        .sorted(Comparator.comparing(StudentSetDTO::degree).thenComparing(StudentSetDTO::curricularYear))
        .toList();
    return new ScheduleEntryDTO(section.getSubjectEdition().getId(), subject.getName(), section.getCode(),
        entry.getSession(), teacher == null ? null : teacher.getNumber(), teacher == null ? null : teacher.getName(),
        studentSets, room.getId(), room.getCode(), entry.getDay(), entry.getStart(), entry.getEnd());
  }

  private static <T> Map<Long, T> byId(List<T> items, Function<T, Long> id) {
    return items.stream().collect(Collectors.toMap(id, Function.identity()));
  }

  private static void refuseIfRunning(ScheduleGenerationDTO generation) {
    if (generation != null && generation.isRunning()) {
      throw new StudyMatchException(ErrorCode.SCHEDULE_ALREADY_GENERATING);
    }
  }

}
