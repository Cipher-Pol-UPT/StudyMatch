package com.studymatch.models;

import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.validation.constraints.NotNull;

// GR14: one room per session, a class split across rooms is a session per room at the same time
@Entity
public class EvaluationSession {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne
  @JoinColumn(name = "assignment_id")
  @NotNull
  private Assignment assignment;

  @NotNull
  @Column(name = "starts_at")
  private LocalDateTime startsAt;

  @NotNull
  @Column(name = "ends_at")
  private LocalDateTime endsAt;

  @ManyToOne
  @JoinColumn(name = "room_id")
  @NotNull
  private Room room;

  @ManyToMany
  private Set<Student> students = new HashSet<>();

  protected EvaluationSession() {
  }

  public EvaluationSession(Assignment assignment, LocalDateTime startsAt, LocalDateTime endsAt, Room room,
      Collection<Student> students) {
    this.assignment = assignment;
    reschedule(startsAt, endsAt, room);
    replaceStudents(students);
  }

  public Long getId() {
    return id;
  }

  public Assignment getAssignment() {
    return assignment;
  }

  public LocalDateTime getStartsAt() {
    return startsAt;
  }

  public LocalDateTime getEndsAt() {
    return endsAt;
  }

  public Room getRoom() {
    return room;
  }

  public Set<Student> getStudents() {
    return Collections.unmodifiableSet(students);
  }

  public boolean hasStarted(LocalDateTime now) {
    return !now.isBefore(startsAt);
  }

  // the service checks this first, before any clash, and that the old time hasn't started
  public static void checkTimes(LocalDateTime startsAt, LocalDateTime endsAt) {
    if (!endsAt.isAfter(startsAt)) {
      throw new StudyMatchException(ErrorCode.SESSION_ENDS_BEFORE_START);
    }
    if (!startsAt.isAfter(LocalDateTime.now())) {
      throw new StudyMatchException(ErrorCode.SESSION_IN_PAST);
    }
  }

  // inside the teaching week like a lesson (#657): Monday to Friday, 8:00 to 20:00, on one day. onGrid also asks for
  // the hour or half hour at both ends, which a presentation slot cut from a period doesn't need
  public static void checkHours(LocalDateTime startsAt, LocalDateTime endsAt, boolean onGrid) {
    boolean inWeek = startsAt.getDayOfWeek().compareTo(DayOfWeek.FRIDAY) <= 0
        && startsAt.toLocalDate().equals(endsAt.toLocalDate())
        && !startsAt.toLocalTime().isBefore(UnavailableSlot.DAY_START)
        && !endsAt.toLocalTime().isAfter(UnavailableSlot.DAY_END);
    if (!inWeek || (onGrid && !(onGrid(startsAt) && onGrid(endsAt)))) {
      throw new StudyMatchException(ErrorCode.SESSION_OUTSIDE_HOURS);
    }
  }

  private static boolean onGrid(LocalDateTime time) {
    return time.getMinute() % UnavailableSlot.SLOT_MINUTES == 0 && time.getSecond() == 0 && time.getNano() == 0;
  }

  public void reschedule(LocalDateTime startsAt, LocalDateTime endsAt, Room room) {
    checkTimes(startsAt, endsAt);
    this.startsAt = startsAt;
    this.endsAt = endsAt;
    this.room = room;
  }

  public void replaceStudents(Collection<Student> students) {
    if (students.isEmpty()) {
      throw new StudyMatchException(ErrorCode.SESSION_WITHOUT_STUDENTS);
    }
    this.students.clear();
    this.students.addAll(students);
  }

  public void addStudent(Student student) {
    students.add(student);
  }

  public void removeStudent(Student student) {
    students.remove(student);
  }

}
