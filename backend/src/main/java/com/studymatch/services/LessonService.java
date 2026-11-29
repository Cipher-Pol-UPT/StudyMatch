package com.studymatch.services;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.CalendarEventDTO;
import com.studymatch.dtos.CalendarQueryDTO;
import com.studymatch.dtos.LessonOverlapDTO;
import com.studymatch.dtos.TimetableLessonDTO;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.ClassSection;
import com.studymatch.models.Lesson;
import com.studymatch.models.Room;
import com.studymatch.models.Teacher;
import com.studymatch.repositories.LessonRepository;

@Service
public class LessonService {

  private final LessonRepository lessonRepository;

  public LessonService(LessonRepository lessonRepository) {
    this.lessonRepository = lessonRepository;
  }

  // the calendar: the classes' lessons in the period, the ones Staff made by hand too (no end or room)
  @Transactional(readOnly = true)
  public List<CalendarEventDTO> calendarOf(Collection<ClassSection> classSections, CalendarQueryDTO query) {
    if (classSections.isEmpty()) {
      return List.of();
    }
    return lessonRepository.findOfSectionsBetween(classSections, query.start(), query.end()).stream()
        .map(CalendarEventDTO::from)
        .toList();
  }

  // a published schedule stores lessons ahead (#347), only the ones that started count for attendance
  public long countLessons(ClassSection classSection) {
    return lessonRepository.countByClassSectionAndStartsAtLessThanEqual(classSection, LocalDateTime.now());
  }

  // analytics: every lesson of these classes that started, in one query
  public List<Lesson> listLessons(Collection<ClassSection> classSections) {
    return lessonRepository.findByClassSectionInAndStartsAtLessThanEqual(classSections, LocalDateTime.now());
  }

  // attendance from the schedule (#351): what Staff picks from, newest first
  public List<Lesson> listHeldLessons(ClassSection classSection) {
    return lessonRepository.findByClassSectionAndStartsAtLessThanEqualOrderByStartsAtDesc(classSection,
        LocalDateTime.now());
  }

  // publishing a schedule (#347)
  public void createLessons(List<Lesson> lessons) {
    lessonRepository.saveAll(lessons);
  }

  // the year's lessons from..to that haven't started, for a republish, a day off or new semester dates.
  // started ones and ones with absences stay
  public void deleteUpcomingLessons(AcademicYear year, LocalDateTime from, LocalDateTime to) {
    LocalDateTime now = LocalDateTime.now();
    lessonRepository.deleteOfYearBetween(year, from.isAfter(now) ? from : now, to);
  }

  // seconds dropped so 9:00 and 9:00:30 are the same lesson, and a future one would count as held
  public LocalDateTime lessonStart(LocalDateTime startsAt) {
    LocalDateTime start = startsAt.truncatedTo(ChronoUnit.MINUTES);
    if (start.isAfter(LocalDateTime.now())) {
      throw new StudyMatchException(ErrorCode.LESSON_IN_FUTURE);
    }
    return start;
  }

  // empty when nobody registered this lesson yet
  public Optional<Lesson> findLesson(ClassSection classSection, LocalDateTime startsAt) {
    return lessonRepository.findByClassSectionAndStartsAt(classSection, startsAt);
  }

  // the first record creates the lesson, a correction reuses it
  public Lesson getOrCreateLesson(ClassSection classSection, LocalDateTime startsAt) {
    return findLesson(classSection, startsAt)
        .orElseGet(() -> lessonRepository.save(new Lesson(classSection, startsAt)));
  }

  public Lesson getLesson(ClassSection classSection, LocalDateTime startsAt) {
    return findLesson(classSection, startsAt)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
  }

  // its absences have to go first
  public void deleteLesson(Lesson lesson) {
    lessonRepository.delete(lesson);
  }

  // GR14: a room with a lesson then can't hold an evaluation session
  public boolean isRoomTaken(Room room, LocalDateTime startsAt, LocalDateTime endsAt) {
    return lessonRepository.existsByRoomAndStartsAtLessThanAndEndsAtGreaterThan(room, endsAt, startsAt);
  }

  // presentation sessions: everything in the room over the periods, read once
  public List<Lesson> listRoomLessons(Room room, LocalDateTime from, LocalDateTime to) {
    return lessonRepository.findByRoomAndStartsAtLessThanAndEndsAtGreaterThan(room, to, from);
  }

  // GR14: only a warning, an exam often replaces a lesson
  public List<LessonOverlapDTO> findOverlaps(Collection<Long> studentNumbers, LocalDateTime startsAt,
      LocalDateTime endsAt) {
    return studentNumbers.isEmpty() ? List.of() : lessonRepository.findOverlaps(studentNumbers, startsAt, endsAt);
  }

  // the published lessons of the week starting on monday, for View a Timetable
  @Transactional(readOnly = true)
  public List<TimetableLessonDTO> weekOfClassSection(ClassSection classSection, LocalDate monday) {
    return toTimetable(lessonRepository.findWeekOfClassSection(classSection, monday.atStartOfDay(),
        monday.plusWeeks(1).atStartOfDay()), true);
  }

  @Transactional(readOnly = true)
  public List<TimetableLessonDTO> weekOfTeacher(Teacher teacher, LocalDate monday) {
    return toTimetable(lessonRepository.findWeekOfTeacher(teacher, monday.atStartOfDay(),
        monday.plusWeeks(1).atStartOfDay()), true);
  }

  // a room's week never says who's teaching, it's also for the campus map
  @Transactional(readOnly = true)
  public List<TimetableLessonDTO> weekOfRoom(Room room, LocalDate monday) {
    return toTimetable(lessonRepository.findWeekOfRoom(room, monday.atStartOfDay(),
        monday.plusWeeks(1).atStartOfDay()), false);
  }

  private static List<TimetableLessonDTO> toTimetable(List<Lesson> lessons, boolean withTeacher) {
    return lessons.stream().map(lesson -> TimetableLessonDTO.from(lesson, withTeacher)).toList();
  }

}
