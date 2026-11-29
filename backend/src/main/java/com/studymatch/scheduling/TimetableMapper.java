package com.studymatch.scheduling;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import com.studymatch.models.ClassSection;
import com.studymatch.models.DegreeSubject;
import com.studymatch.models.Room;
import com.studymatch.models.Subject;
import com.studymatch.models.UnavailableSlot;
import com.studymatch.models.WeeklySession;

// from a semester's rooms, sections and unavailable slots to a TimetableProblem, and from the answer back
public final class TimetableMapper {

  // Monday to Friday, 8:00 to 20:00 in 30-minute slots (GR13)
  public static final int DAYS = 5;
  public static final int SLOTS_PER_DAY = 24;

  // one course of the problem: session `session` of the section's subject
  public record CourseKey(Long sectionId, int session) {
  }

  // the students who follow the same timetable (GR13)
  public record StudentSet(Long degreeId, int curricularYear, String sectionCode) {
  }

  public record ScheduledSession(Long sectionId, int session, Long roomId, DayOfWeek day, LocalTime start,
      LocalTime end) {
  }

  private final TimetableProblem problem;
  private final List<CourseKey> courses;
  private final List<Room> rooms;
  private final List<Long> teachers;
  private final List<StudentSet> studentSets;
  private final List<Object> people;
  private final List<Integer> minutes;

  private TimetableMapper(TimetableProblem problem, List<CourseKey> courses, List<Room> rooms, List<Long> teachers,
      List<StudentSet> studentSets, List<Object> people, List<Integer> minutes) {
    this.problem = problem;
    this.courses = courses;
    this.rooms = rooms;
    this.teachers = teachers;
    this.studentSets = studentSets;
    this.people = people;
    this.minutes = minutes;
  }

  // students: how many are enrolled in each section, by section id
  public static TimetableMapper map(int semester, List<Room> allRooms, List<ClassSection> sections,
      Map<Long, Integer> students, List<UnavailableSlot> unavailable) {
    List<Room> rooms = allRooms.stream().filter(Room::isActive).sorted(Comparator.comparing(Room::getId)).toList();
    List<TimetableProblem.Room> problemRooms = rooms.stream()
        .map(r -> new TimetableProblem.Room(r.getCapacity(), r.getType().ordinal())).toList();

    // a person is their index in this map: each class adds its teacher, then its student sets, so they're mixed
    Map<Object, Integer> people = new LinkedHashMap<>();
    List<CourseKey> keys = new ArrayList<>();
    List<Integer> minutes = new ArrayList<>();
    List<TimetableProblem.Course> courses = new ArrayList<>();
    List<ClassSection> sorted = sections.stream().sorted(Comparator.comparing(ClassSection::getId)).toList();
    for (ClassSection section : sorted) {
      Subject subject = section.getSubjectEdition().getSubject();
      List<DegreeSubject> inSemester = subject.getDegreeSubjects().stream()
          .filter(ds -> ds.getSemester() == semester)
          .sorted(Comparator.comparing(DegreeSubject::getId)).toList();
      if (inSemester.isEmpty()) {
        continue;
      }
      if (section.getTeacher() == null) {
        throw new IllegalArgumentException("section " + section.getId() + " has no teacher");
      }
      List<Integer> mine = new ArrayList<>();
      mine.add(people.computeIfAbsent(section.getTeacher().getNumber(), x -> people.size()));
      for (DegreeSubject ds : inSemester) {
        StudentSet set = new StudentSet(ds.getDegree().getId(), ds.getCurricularYear(), section.getCode());
        int index = people.computeIfAbsent(set, x -> people.size());
        if (!mine.contains(index)) {
          mine.add(index);
        }
      }
      int[] list = mine.stream().mapToInt(Integer::intValue).toArray();
      List<WeeklySession> sessions = subject.getWeeklySessions();
      for (int i = 0; i < sessions.size(); i++) {
        WeeklySession session = sessions.get(i);
        keys.add(new CourseKey(section.getId(), i));
        minutes.add(session.getMinutes());
        courses.add(new TimetableProblem.Course(session.getMinutes() / WeeklySession.SLOT_MINUTES,
            students.getOrDefault(section.getId(), 0), session.getRoomType().ordinal(), list));
      }
    }

    // everyone is free all week, except the slots teachers marked
    int all = (1 << SLOTS_PER_DAY) - 1;
    int[][] availability = new int[people.size()][DAYS];
    for (int[] person : availability) {
      Arrays.fill(person, all);
    }
    for (UnavailableSlot slot : unavailable) {
      Integer p = people.get(slot.getTeacher().getNumber());
      if (p != null) {
        availability[p][slot.getDay().getValue() - 1] &= ~(1 << slotOf(slot.getStart()));
      }
    }

    List<Long> teachers = new ArrayList<>();
    List<StudentSet> studentSets = new ArrayList<>();
    for (Object person : people.keySet()) {
      if (person instanceof StudentSet set) {
        studentSets.add(set);
      } else {
        teachers.add((Long) person);
      }
    }
    TimetableProblem problem = new TimetableProblem(DAYS, SLOTS_PER_DAY, problemRooms, courses, availability);
    return new TimetableMapper(problem, List.copyOf(keys), rooms, List.copyOf(teachers), List.copyOf(studentSets),
        List.copyOf(people.keySet()), List.copyOf(minutes));
  }

  // the slot a time starts, 0 at 8:00
  static int slotOf(LocalTime time) {
    return (int) (ChronoUnit.MINUTES.between(UnavailableSlot.DAY_START, time) / WeeklySession.SLOT_MINUTES);
  }

  static LocalTime timeOf(int slot) {
    return UnavailableSlot.DAY_START.plusMinutes((long) slot * WeeklySession.SLOT_MINUTES);
  }

  // the problem's rooms in its order, the active ones by id
  List<Room> rooms() {
    return rooms;
  }

  public TimetableProblem problem() {
    return problem;
  }

  public List<CourseKey> courses() {
    return courses;
  }

  public List<Long> teachers() {
    return teachers;
  }

  public List<StudentSet> studentSets() {
    return studentSets;
  }

  // person p of the problem: a teacher's number (Long) or a StudentSet
  public Object person(int p) {
    return people.get(p);
  }

  public List<ScheduledSession> sessions(Timetable timetable) {
    List<ScheduledSession> sessions = new ArrayList<>();
    for (int c = 0; c < courses.size(); c++) {
      LocalTime start = timeOf(timetable.slot(c, SLOTS_PER_DAY));
      sessions.add(new ScheduledSession(courses.get(c).sectionId(), courses.get(c).session(),
          rooms.get(timetable.room(c)).getId(), DayOfWeek.of(timetable.day(c, SLOTS_PER_DAY) + 1), start,
          start.plusMinutes(minutes.get(c))));
    }
    return sessions;
  }

}
