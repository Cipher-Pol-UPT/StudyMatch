package com.studymatch.services;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalDouble;
import java.util.Set;
import java.util.function.ToLongFunction;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.AttendanceRequestDTO;
import com.studymatch.dtos.AttendanceSheetDTO;
import com.studymatch.dtos.CategoryLevelDTO;
import com.studymatch.dtos.ClassmateDTO;
import com.studymatch.dtos.EditionStudentDTO;
import com.studymatch.dtos.EnrolmentRecordDTO;
import com.studymatch.dtos.EnrolmentResultDTO;
import com.studymatch.dtos.EnrolmentResultDTO.Result;
import com.studymatch.dtos.HeldLessonDTO;
import com.studymatch.dtos.MyAttendanceDTO;
import com.studymatch.dtos.MyRecordDTO;
import com.studymatch.dtos.PersonalityProfileDTO;
import com.studymatch.dtos.TutorRankingDTO;
import com.studymatch.dtos.UnfinishedEnrolmentDTO;
import com.studymatch.enums.EnrolmentStatus;
import com.studymatch.enums.NotificationTarget;
import com.studymatch.enums.NotificationType;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.Absence;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Category;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Lesson;
import com.studymatch.models.Student;
import com.studymatch.models.Subject;
import com.studymatch.models.SubjectEdition;
import com.studymatch.repositories.EnrolmentRepository;
import com.studymatch.utils.EnrolmentCsvReader;

@Service
public class EnrolmentService {

  private final EnrolmentRepository enrolmentRepository;
  private final LessonService lessonService;
  private final AbsenceService absenceService;
  private final SubjectEditionService subjectEditionService;
  private final AcademicYearService academicYearService;
  private final NotificationService notificationService;

  public EnrolmentService(EnrolmentRepository enrolmentRepository, LessonService lessonService,
      AbsenceService absenceService, SubjectEditionService subjectEditionService,
      AcademicYearService academicYearService, NotificationService notificationService) {
    this.enrolmentRepository = enrolmentRepository;
    this.lessonService = lessonService;
    this.absenceService = absenceService;
    this.subjectEditionService = subjectEditionService;
    this.academicYearService = academicYearService;
    this.notificationService = notificationService;
  }

  // enrol students: the students come from the controller since StudentService already depends on this service
  @Transactional
  public List<EnrolmentResultDTO> enrolStudents(Long subjectEditionId, String classSectionCode,
      List<Long> studentNumbers, Map<Long, Student> students) {
    return enrolAll(subjectEditionId, classSectionCode, studentNumbers, students);
  }

  // enrol students (CSV): same as above, each result just gets its spreadsheet row
  @Transactional
  public List<EnrolmentResultDTO> importEnrolments(Long subjectEditionId, String classSectionCode,
      List<EnrolmentCsvReader.Row> rows, Map<Long, Student> students) {
    List<EnrolmentResultDTO> results = enrolAll(subjectEditionId, classSectionCode,
        rows.stream().map(EnrolmentCsvReader.Row::number).toList(), students);
    return IntStream.range(0, rows.size())
        .mapToObj(i -> results.get(i).atRow(rows.get(i).row()))
        .toList();
  }

  // one result per number in the order sent, so both endpoints treat bad and repeated numbers the same
  private List<EnrolmentResultDTO> enrolAll(Long subjectEditionId, String classSectionCode, List<Long> numbers,
      Map<Long, Student> students) {
    // locked so two Staff enrolling at the same time can't both enrol the same student
    SubjectEdition edition = subjectEditionService.getLockedCurrentEdition(subjectEditionId);
    ClassSection classSection = edition.getClassSection(classSectionCode.trim());

    Set<Long> seen = new HashSet<>();
    List<EnrolmentResultDTO> results = new ArrayList<>();
    for (Long number : numbers) {
      if (number == null || number <= 0) {
        results.add(EnrolmentResultDTO.of(number, null, Result.INVALID_NUMBER));
      } else if (!seen.add(number)) {
        results.add(EnrolmentResultDTO.of(number, null, Result.DUPLICATE));
      } else {
        results.add(enrol(number, students.get(number), edition, classSection));
      }
    }
    return results;
  }

  private EnrolmentResultDTO enrol(Long number, Student student, SubjectEdition edition, ClassSection classSection) {
    if (student == null) {
      return EnrolmentResultDTO.of(number, null, Result.NOT_FOUND);
    }
    Result result = Result.ENROLLED;
    if (enrolmentRepository.existsByStudentAndSubjectEdition(student, edition)) {
      result = Result.ALREADY_ENROLLED;
    } else if (enrolmentRepository.existsByStudentAndSubjectEdition_SubjectAndStatus(student, edition.getSubject(),
        EnrolmentStatus.PASSED)) {
      result = Result.ALREADY_PASSED;
    } else {
      enrolmentRepository.save(new Enrolment(student, classSection));
    }
    return EnrolmentResultDTO.of(number, student.getName(), result);
  }

  // change class: the same enrolment moves, so its grades and absences stay with the student
  @Transactional
  public EnrolmentRecordDTO changeClass(Long subjectEditionId, Long studentNumber, String classSectionCode) {
    // locked so a lesson of either class can't be registered halfway through the move
    SubjectEdition edition = subjectEditionService.getLockedCurrentEdition(subjectEditionId);
    ClassSection classSection = edition.getClassSection(classSectionCode.trim());
    Enrolment enrolment = getEnrolment(subjectEditionId, studentNumber);
    enrolment.changeClassSection(classSection);
    return EnrolmentRecordDTO.from(enrolment);
  }

  public boolean isTaughtBy(Student student, Long teacherNumber) {
    return enrolmentRepository.existsByStudentAndSubjectEdition_Teachers_Number(student, teacherNumber);
  }

  // any enrolment counts, even one still in progress
  public boolean hasAcademicHistory(Student student) {
    return enrolmentRepository.existsByStudent(student);
  }

  // join StudyRoom (#45): the student is enrolled in the subject's newest (current) edition
  public boolean isEnrolledInCurrentEdition(Long studentNumber, Subject subject) {
    return academicYearService.findCurrent()
        .map(year -> enrolmentRepository
            .existsByStudent_NumberAndSubjectEdition_SubjectAndSubjectEdition_AcademicYear(studentNumber, subject, year))
        .orElse(false);
  }

  // StudyRoom suggestions (#449): the subjects the student is taking this year and hasn't passed yet.
  public List<Subject> listStudyRoomSubjects(Long studentNumber) {
    return academicYearService.findCurrent()
        .map(year -> enrolmentRepository.findStudyRoomSubjects(studentNumber, year, EnrolmentStatus.PASSED))
        .orElse(List.of());
  }

  public boolean hasPassed(Long studentNumber, Subject subject) {
    return enrolmentRepository.existsByStudent_NumberAndSubjectEdition_SubjectAndStatus(studentNumber, subject,
        EnrolmentStatus.PASSED);
  }

  // analytics: every enrolment of the year
  public List<Enrolment> listEnrolments(AcademicYear academicYear) {
    return enrolmentRepository.findBySubjectEdition_AcademicYear(academicYear);
  }

  // generate schedule: students in each class of the year by section id, a class nobody is in isn't there
  @Transactional(readOnly = true)
  public Map<Long, Integer> countByClassSection(AcademicYear academicYear) {
    return enrolmentRepository.countByClassSection(academicYear).stream()
        .collect(Collectors.toMap(EnrolmentRepository.SectionCount::getSectionId, c -> (int) c.getStudents()));
  }

  // publish schedule: everyone in these classes, once each
  public Set<Student> studentsOf(Collection<ClassSection> classSections) {
    return enrolmentRepository.findWithStudentByClassSectionIn(classSections).stream()
        .map(Enrolment::getStudent)
        .collect(Collectors.toSet());
  }

  public Double getAttendanceRate(Student student) {
    return attendanceRate(enrolmentRepository.findByStudent(student));
  }

  // view students (#718): getAttendanceRate for a whole page in three selects, not a few per enrolment, by student
  // number. a student without lessons yet isn't in it
  public Map<Long, Double> getAttendanceRates(Collection<Student> students) {
    if (students.isEmpty()) {
      return Map.of();
    }
    List<Enrolment> enrolments = enrolmentRepository.findWithSubjectByStudentIn(students);
    Map<Long, Long> lessons = lessonService.countLessonsByClass(enrolments.stream()
        .map(Enrolment::getClassSection).distinct().toList());
    Map<Long, Long> absences = absenceService.countUnjustifiedAbsencesByEnrolment(enrolments);
    Map<Long, Double> rates = new HashMap<>();
    enrolments.stream()
        .collect(Collectors.groupingBy(enrolment -> enrolment.getStudent().getNumber()))
        .forEach((number, ofStudent) -> {
          Double rate = attendanceRate(ofStudent,
              enrolment -> lessons.getOrDefault(enrolment.getClassSection().getId(), 0L),
              enrolment -> absences.getOrDefault(enrolment.getId(), 0L));
          if (rate != null) {
            rates.put(number, rate);
          }
        });
    return rates;
  }

  // what generate groups knows about a student, null where there's nothing yet
  public record GroupingEvidence(Double level, Double attendance) {
  }

  // the category first, everything when the category has nothing yet (GR6); no attendance with a statute (GR7)
  // for many students in three selects, not a few per student, by student number
  public Map<Long, GroupingEvidence> getGroupingEvidence(Collection<Student> students, Long categoryId) {
    if (students.isEmpty()) {
      return Map.of();
    }
    List<Enrolment> enrolments = enrolmentRepository.findWithSubjectByStudentIn(students);
    Map<Long, Long> lessons = lessonService.countLessonsByClass(enrolments.stream()
        .map(Enrolment::getClassSection).distinct().toList());
    Map<Long, Long> absences = absenceService.countUnjustifiedAbsencesByEnrolment(enrolments);
    Map<Long, List<Enrolment>> byStudent = enrolments.stream()
        .collect(Collectors.groupingBy(enrolment -> enrolment.getStudent().getNumber()));
    Map<Long, GroupingEvidence> evidence = new HashMap<>();
    for (Student student : students) {
      evidence.put(student.getNumber(), groupingEvidence(student, byStudent.getOrDefault(student.getNumber(),
          List.of()), categoryId, enrolment -> lessons.getOrDefault(enrolment.getClassSection().getId(), 0L),
          enrolment -> absences.getOrDefault(enrolment.getId(), 0L)));
    }
    return evidence;
  }

  private static GroupingEvidence groupingEvidence(Student student, List<Enrolment> enrolments, Long categoryId,
      ToLongFunction<Enrolment> lessons, ToLongFunction<Enrolment> absences) {
    List<Enrolment> inCategory = enrolments.stream()
        .filter(enrolment -> categoryOf(enrolment).getId().equals(categoryId)).toList();
    OptionalDouble categoryLevel = inCategory.stream().filter(Enrolment::isFinished)
        .mapToInt(Enrolment::getFinalGrade).average();
    Double level = categoryLevel.isPresent() ? Double.valueOf(categoryLevel.getAsDouble())
        : weightedAverage(enrolments.stream().filter(Enrolment::isFinished).toList());
    Double attendance = null;
    if (!student.hasActiveStatute()) {
      attendance = attendanceRate(inCategory, lessons, absences);
      attendance = attendance != null ? attendance : attendanceRate(enrolments, lessons, absences);
    }
    return new GroupingEvidence(level, attendance);
  }

  private Double attendanceRate(List<Enrolment> enrolments) {
    return attendanceRate(enrolments, enrolment -> lessonService.countLessons(enrolment.getClassSection()),
        absenceService::countUnjustifiedAbsences);
  }

  private static Double attendanceRate(List<Enrolment> enrolments, ToLongFunction<Enrolment> lessons,
      ToLongFunction<Enrolment> absences) {
    long lessonCount = 0;
    long absenceCount = 0;
    for (Enrolment enrolment : enrolments) {
      lessonCount += lessons.applyAsLong(enrolment);
      absenceCount += absences.applyAsLong(enrolment);
    }
    return attendanceRate(lessonCount, absenceCount);
  }

  // attendance in one subject only (what the teacher sees)
  public Double getSubjectAttendanceRate(Enrolment enrolment) {
    return attendanceRate(lessonService.countLessons(enrolment.getClassSection()),
        absenceService.countUnjustifiedAbsences(enrolment));
  }

  // null before the first lesson, there's nothing to measure yet
  private static Double attendanceRate(long lessons, long absences) {
    if (lessons == 0) {
      return null;
    }
    return 100.0 * (lessons - absences) / lessons;
  }

  // students with an active statute show "attendance not applicable" (GR7)
  private Double attendanceUnlessStatute(Enrolment enrolment) {
    return enrolment.getStudent().hasActiveStatute() ? null : getSubjectAttendanceRate(enrolment);
  }

  // attendance warning (#452): only when this save takes it past a line, so saving the same lesson again sends
  // nothing and going back above warns again on the next drop. before the first lesson counts as full
  private void warnAttendance(Enrolment enrolment, Double before) {
    Double after = attendanceUnlessStatute(enrolment);
    if (after == null) {
      return;
    }
    double was = before != null ? before : 100;
    NotificationType type;
    if (after < Enrolment.MINIMUM_ATTENDANCE && was >= Enrolment.MINIMUM_ATTENDANCE) {
      type = NotificationType.ATTENDANCE_BELOW_MINIMUM;
    } else if (after <= Enrolment.ATTENDANCE_WARNING && was > Enrolment.ATTENDANCE_WARNING) {
      type = NotificationType.ATTENDANCE_WARNING;
    } else {
      return;
    }
    SubjectEdition edition = enrolment.getSubjectEdition();
    // rounded down, 69.6% below the minimum mustn't read as 70%
    notificationService.notify(enrolment.getStudent(), type, NotificationTarget.SUBJECT_EDITION, edition.getId(),
        Map.of("subject", edition.getSubject().getName(), "attendance", (int) Math.floor(after),
            "minimum", Enrolment.MINIMUM_ATTENDANCE));
  }

  // register attendance: the sheet Staff fills in, with the existing record if the lesson was registered before
  @Transactional(readOnly = true)
  public AttendanceSheetDTO getAttendanceSheet(Long subjectEditionId, String classSectionCode,
      LocalDateTime startsAt) {
    ClassSection classSection = subjectEditionService.getEdition(subjectEditionId)
        .getClassSection(classSectionCode.trim());
    LocalDateTime start = lessonService.lessonStart(startsAt);
    return attendanceSheet(classSection, start, lessonService.findLesson(classSection, start));
  }

  // attendance from the schedule (#351): the class's lessons that started, published and extra ones
  @Transactional(readOnly = true)
  public List<HeldLessonDTO> listHeldLessons(Long subjectEditionId, String classSectionCode) {
    ClassSection classSection = subjectEditionService.getEdition(subjectEditionId)
        .getClassSection(classSectionCode.trim());
    return lessonService.listHeldLessons(classSection).stream().map(HeldLessonDTO::from).toList();
  }

  // register attendance: the first record and a correction are the same call
  @Transactional
  public AttendanceSheetDTO registerAttendance(Long subjectEditionId, AttendanceRequestDTO request) {
    // locked so two Staff saving the same lesson at once can't both create it
    ClassSection classSection = subjectEditionService.getLockedCurrentEdition(subjectEditionId)
        .getClassSection(request.classSection().trim());
    LocalDateTime start = lessonService.lessonStart(request.startsAt());
    List<Enrolment> enrolments = classEnrolments(classSection);

    Map<Long, Enrolment> byNumber = enrolments.stream()
        .collect(Collectors.toMap(enrolment -> enrolment.getStudent().getNumber(), enrolment -> enrolment));
    // a number sent twice keeps its last justified value
    Map<Enrolment, Boolean> absent = new HashMap<>();
    for (AttendanceRequestDTO.AbsentStudent student : request.absences()) {
      Enrolment enrolment = byNumber.get(student.studentNumber());
      if (enrolment == null) {
        throw new StudyMatchException(ErrorCode.STUDENT_NOT_ENROLLED, Map.of("number", student.studentNumber()));
      }
      absent.put(enrolment, student.justified());
    }

    // before anything changes, so a new lesson counts in the after only
    Map<Enrolment, Double> before = new HashMap<>();
    enrolments.forEach(enrolment -> before.put(enrolment, attendanceUnlessStatute(enrolment)));
    // a published lesson is reused here, an extra one is created without a room
    Lesson lesson = lessonService.getOrCreateLesson(classSection, start);
    lesson.registerAttendance();
    absenceService.registerAbsences(lesson, enrolments, absent);
    enrolments.forEach(enrolment -> warnAttendance(enrolment, before.get(enrolment)));
    return attendanceSheet(classSection, start, Optional.of(lesson));
  }

  // a lesson saved with the wrong time or class would count as held for everyone, so it can be removed
  @Transactional
  public void deleteLesson(Long subjectEditionId, String classSectionCode, LocalDateTime startsAt) {
    ClassSection classSection = subjectEditionService.getLockedCurrentEdition(subjectEditionId)
        .getClassSection(classSectionCode.trim());
    Lesson lesson = lessonService.getLesson(classSection, lessonService.lessonStart(startsAt));
    absenceService.deleteAbsences(lesson);
    // a published lesson is part of the timetable, only its record goes
    if (lesson.isPublished()) {
      lesson.clearAttendance();
    } else {
      lessonService.deleteLesson(lesson);
    }
  }

  private AttendanceSheetDTO attendanceSheet(ClassSection classSection, LocalDateTime startsAt,
      Optional<Lesson> lesson) {
    Map<Enrolment, Absence> absences = lesson.map(absenceService::listAbsences).orElse(List.of()).stream()
        .collect(Collectors.toMap(Absence::getEnrolment, absence -> absence));
    List<AttendanceSheetDTO.Row> rows = classEnrolments(classSection).stream()
        .map(enrolment -> AttendanceSheetDTO.Row.from(enrolment, absences.get(enrolment),
            attendanceUnlessStatute(enrolment)))
        .toList();
    return new AttendanceSheetDTO(classSection.getCode(), startsAt,
        lesson.map(Lesson::isAttendanceRegistered).orElse(false), rows);
  }

  // by name like the other lists
  private List<Enrolment> classEnrolments(ClassSection classSection) {
    return enrolmentRepository.findByClassSection(classSection).stream()
        .sorted(Comparator.comparing((Enrolment enrolment) -> enrolment.getStudent().getName())
            .thenComparing(enrolment -> enrolment.getStudent().getNumber()))
        .toList();
  }

  public List<Enrolment> getEnrolments(Student student) {
    return enrolmentRepository.findByStudent(student);
  }

  // list my subjects: every edition the student was ever enrolled in, finished or not, newest year first
  @Transactional(readOnly = true)
  public List<EnrolmentRecordDTO> listMySubjects(Long studentNumber) {
    return listMyEnrolments(studentNumber).stream()
        .map(EnrolmentRecordDTO::from)
        .sorted(EnrolmentRecordDTO.NEWEST_FIRST)
        .toList();
  }

  // with the subject, year and class loaded, for my subjects and my grades
  public List<Enrolment> listMyEnrolments(Long studentNumber) {
    return enrolmentRepository.findByStudent_Number(studentNumber);
  }

  // one of the student's own editions; one they were never in is NOT_FOUND, like list classmates
  public Enrolment getMyEnrolment(Long subjectEditionId, Long studentNumber) {
    return enrolmentRepository.findBySubjectEditionIdAndStudent_Number(subjectEditionId, studentNumber)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
  }

  // student information: the same average and category levels staff see, plus every final grade, newest first
  @Transactional(readOnly = true)
  public MyRecordDTO getMyRecord(Long studentNumber) {
    List<Enrolment> finished = listMyEnrolments(studentNumber).stream().filter(Enrolment::isFinished).toList();
    List<EnrolmentRecordDTO> history = finished.stream()
        .map(EnrolmentRecordDTO::from)
        .sorted(EnrolmentRecordDTO.NEWEST_FIRST)
        .toList();
    return new MyRecordDTO(weightedAverage(finished), categoryLevels(finished), history);
  }

  // attendance warning (#452): each subject of the current year by name, a student with a statute gets no figures
  @Transactional(readOnly = true)
  public MyAttendanceDTO getMyAttendance(Student student) {
    List<MyAttendanceDTO.SubjectAttendance> subjects = academicYearService.findCurrent()
        .map(year -> listMyEnrolments(student.getNumber()).stream()
            .filter(enrolment -> enrolment.getSubjectEdition().getAcademicYear().getStartYear() == year.getStartYear())
            .map(enrolment -> MyAttendanceDTO.SubjectAttendance.from(enrolment, attendanceUnlessStatute(enrolment)))
            .sorted(Comparator.comparing(MyAttendanceDTO.SubjectAttendance::subjectName))
            .toList())
        .orElse(List.of());
    return new MyAttendanceDTO(Enrolment.MINIMUM_ATTENDANCE, Enrolment.ATTENDANCE_WARNING,
        !student.hasActiveStatute(), subjects);
  }

  // apply for tutoring (#41): the subjects the student already passed, one enrolment per subject
  public List<Enrolment> getPassedEnrolments(Student student) {
    return enrolmentRepository.findByStudent(student).stream()
        .filter(enrolment -> enrolment.getStatus() == EnrolmentStatus.PASSED)
        .toList();
  }

  // apply for tutoring (#41): the passed enrolment for a subject, NOT_ELIGIBLE if the student hasn't passed it
  public Enrolment getPassedEnrolment(Student student, Long subjectId) {
    return findPassedEnrolment(student, subjectId)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_ELIGIBLE_FOR_TUTORING));
  }

  // see decided tutor applications (#659): empty when a grade correction took the pass away after applying
  public Optional<Enrolment> findPassedEnrolment(Student student, Long subjectId) {
    return getPassedEnrolments(student).stream()
        .filter(enrolment -> enrolment.getSubjectEdition().getSubject().getId().equals(subjectId))
        .findFirst();
  }

  // apply for tutoring (#41): the finished grades of an edition, best first
  private List<Integer> finishedGrades(SubjectEdition edition) {
    return enrolmentRepository.findBySubjectEditionId(edition.getId()).stream()
        .filter(Enrolment::isFinished)
        .map(Enrolment::getFinalGrade)
        .sorted(Comparator.reverseOrder())
        .toList();
  }

  // position (1 is the best), how many students are ranked, and whether the grade is in the top 5%
  // (rounded up, minimum one student, ties at the cut-off all eligible)
  public TutorRankingDTO getTutorRanking(Enrolment enrolment) {
    return rank(enrolment.getFinalGrade(), finishedGrades(enrolment.getSubjectEdition()));
  }

  // see decided tutor applications (#659): the passed enrolments of many applicants in these subjects, in one select
  public List<Enrolment> findPassedEnrolments(Collection<Student> students, Collection<Long> subjectIds) {
    if (students.isEmpty()) {
      return List.of();
    }
    return enrolmentRepository.findByStudentInAndSubjectEdition_Subject_IdInAndStatus(students, subjectIds,
        EnrolmentStatus.PASSED);
  }

  // see decided tutor applications (#659): the ranking of each enrolment by its id, every edition's grades loaded
  // in one select instead of once per applicant
  public Map<Long, TutorRankingDTO> getTutorRankings(Collection<Enrolment> enrolments) {
    if (enrolments.isEmpty()) {
      return Map.of();
    }
    Set<Long> editionIds = enrolments.stream()
        .map(enrolment -> enrolment.getSubjectEdition().getId())
        .collect(Collectors.toSet());
    Map<Long, List<Integer>> gradesByEdition = enrolmentRepository.findFinishedGrades(editionIds).stream()
        .collect(Collectors.groupingBy(EnrolmentRepository.EditionGrade::getEditionId,
            Collectors.mapping(EnrolmentRepository.EditionGrade::getGrade, Collectors.toList())));
    return enrolments.stream().collect(Collectors.toMap(Enrolment::getId, enrolment -> rank(enrolment.getFinalGrade(),
        gradesByEdition.get(enrolment.getSubjectEdition().getId()).stream().sorted(Comparator.reverseOrder()).toList())));
  }

  // grades are the edition's finished ones, best first, and include this one
  private static TutorRankingDTO rank(int grade, List<Integer> grades) {
    int position = (int) grades.stream().filter(other -> other > grade).count() + 1;
    int cutoffCount = Math.max(1, (int) Math.ceil(grades.size() * 0.05));
    boolean eligible = grade >= grades.get(cutoffCount - 1);
    return new TutorRankingDTO(position, grades.size(), eligible);
  }

  // only students of this edition can be picked, the number goes back so the message can say which one
  public Student getEnrolledStudent(Long subjectEditionId, Long studentNumber) {
    return getEnrolment(subjectEditionId, studentNumber).getStudent();
  }

  public Enrolment getEnrolment(Long subjectEditionId, Long studentNumber) {
    return enrolmentRepository.findBySubjectEditionIdAndStudent_Number(subjectEditionId, studentNumber)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.STUDENT_NOT_ENROLLED, Map.of("number", studentNumber)));
  }

  // grade sheet rows, by name like the student list
  public List<Enrolment> listEnrolments(Long subjectEditionId) {
    return enrolmentRepository.findBySubjectEditionId(subjectEditionId).stream()
        .sorted(Comparator.comparing((Enrolment enrolment) -> enrolment.getStudent().getName())
            .thenComparing(enrolment -> enrolment.getStudent().getNumber()))
        .toList();
  }

  // the warning before starting a new year, grouped by subject and class so Staff knows who to chase
  @Transactional(readOnly = true)
  public List<UnfinishedEnrolmentDTO> listUnfinished(AcademicYear academicYear) {
    return enrolmentRepository.findBySubjectEdition_AcademicYearAndFinalGradeIsNull(academicYear).stream()
        .map(UnfinishedEnrolmentDTO::from)
        .sorted(Comparator.comparing(UnfinishedEnrolmentDTO::subjectCode)
            .thenComparing(UnfinishedEnrolmentDTO::classSection)
            .thenComparing(UnfinishedEnrolmentDTO::studentName)
            .thenComparing(UnfinishedEnrolmentDTO::studentNumber))
        .toList();
  }

  // view students (teacher): an edition has a few hundred students at most, so filtering here is fine
  @Transactional(readOnly = true)
  public List<EditionStudentDTO> listStudentsOfEdition(Long subjectEditionId, String search, String classSection) {
    String searchText = search == null ? "" : search.trim();
    String classCode = classSection == null ? "" : classSection.trim();
    return enrolmentRepository.findBySubjectEditionId(subjectEditionId).stream()
        .filter(enrolment -> classCode.isEmpty() || enrolment.getClassSection().getCode().equalsIgnoreCase(classCode))
        .filter(enrolment -> searchText.isEmpty() || matchesSearch(enrolment.getStudent(), searchText))
        .map(this::toEditionStudent)
        .sorted(Comparator.comparing(EditionStudentDTO::name).thenComparing(EditionStudentDTO::number))
        .toList();
  }

  // list classmates: you included, so the page can open your own profile. Not enrolled is NOT_FOUND, as if the
  // edition didn't exist, and blocked accounts are left out
  @Transactional(readOnly = true)
  public List<ClassmateDTO> listClassmates(Long subjectEditionId, Long studentNumber) {
    List<Enrolment> enrolments = enrolmentRepository.findWithStudentBySubjectEditionId(subjectEditionId);
    if (enrolments.stream().noneMatch(enrolment -> enrolment.getStudent().getNumber().equals(studentNumber))) {
      throw new StudyMatchException(ErrorCode.NOT_FOUND);
    }
    return enrolments.stream()
        .filter(enrolment -> !enrolment.getStudent().isBlocked())
        .map(ClassmateDTO::from)
        .sorted(Comparator.comparing(ClassmateDTO::name).thenComparing(ClassmateDTO::number))
        .toList();
  }

  // part of the name (any capitals) or the exact number
  private static boolean matchesSearch(Student student, String search) {
    return student.getName().toLowerCase().contains(search.toLowerCase())
        || student.getNumber().toString().equals(search);
  }

  private EditionStudentDTO toEditionStudent(Enrolment enrolment) {
    Student student = enrolment.getStudent();
    return new EditionStudentDTO(student.getNumber(), student.getName(), enrolment.getClassSection().getCode(),
        PersonalityProfileDTO.from(student.getPersonalityProfile()),
        getCategoryLevel(student, categoryOf(enrolment).getId()), attendanceUnlessStatute(enrolment),
        student.hasActiveStatute());
  }

  // finished subjects only, weighted by ECTS, so a 10 ECTS subject counts twice as much as a 5 ECTS one
  public Double getAverageGrade(Student student) {
    return weightedAverage(finishedEnrolments(student));
  }

  // analytics: the average of many students in one query, keyed by number; students with nothing finished are left out
  public Map<Long, Double> getAverageGrades(Collection<Student> students) {
    Map<Long, Double> averages = new HashMap<>();
    if (students.isEmpty()) {
      return averages;
    }
    enrolmentRepository.findByStudentInAndFinalGradeIsNotNull(students).stream()
        .collect(Collectors.groupingBy(enrolment -> enrolment.getStudent().getNumber()))
        .forEach((number, finished) -> averages.put(number, weightedAverage(finished)));
    return averages;
  }

  // weighted by ECTS, null when there's nothing to weigh
  private static Double weightedAverage(List<Enrolment> finished) {
    double weightedSum = 0;
    int totalEcts = 0;
    for (Enrolment enrolment : finished) {
      int ects = enrolment.getSubjectEdition().getSubject().getEcts();
      weightedSum += ects * enrolment.getFinalGrade();
      totalEcts += ects;
    }
    return totalEcts == 0 ? null : weightedSum / totalEcts;
  }

  // one level per category the student has finished something in, sorted by category name
  public List<CategoryLevelDTO> getCategoryLevels(Student student) {
    return categoryLevels(finishedEnrolments(student));
  }

  private static List<CategoryLevelDTO> categoryLevels(List<Enrolment> finished) {
    Map<Long, List<Enrolment>> byCategory = finished.stream()
        .collect(Collectors.groupingBy(enrolment -> categoryOf(enrolment).getId()));

    return byCategory.values().stream()
        .map(enrolments -> new CategoryLevelDTO(categoryOf(enrolments.getFirst()).getId(),
            categoryOf(enrolments.getFirst()).getName(),
            enrolments.stream().mapToInt(Enrolment::getFinalGrade).average().orElseThrow()))
        .sorted(Comparator.comparing(CategoryLevelDTO::category))
        .toList();
  }

  // null when the student hasn't finished anything in that category yet
  public Double getCategoryLevel(Student student, Long categoryId) {
    return getCategoryLevels(student).stream()
        .filter(level -> level.categoryId().equals(categoryId))
        .map(CategoryLevelDTO::level)
        .findFirst()
        .orElse(null);
  }

  private List<Enrolment> finishedEnrolments(Student student) {
    return enrolmentRepository.findByStudent(student).stream().filter(Enrolment::isFinished).toList();
  }

  private static Category categoryOf(Enrolment enrolment) {
    return enrolment.getSubjectEdition().getSubject().getCategory();
  }

}
