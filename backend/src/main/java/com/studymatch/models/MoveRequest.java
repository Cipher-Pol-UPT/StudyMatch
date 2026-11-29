package com.studymatch.models;

import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.time.LocalTime;

import com.studymatch.enums.MoveRequestStatus;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.validation.constraints.NotNull;

// Move a Class (#349): a teacher marked a slot where they teach in a published schedule. The request names the
// session (the class and its index in the weekly plan), and where it was then; the published entry is looked up
// again when Staff opens it, since publishing again replaces the entries
@Entity
public class MoveRequest {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne
  @JoinColumn(name = "academic_year_id")
  @NotNull
  private AcademicYear academicYear;

  @NotNull
  private int semester;

  @ManyToOne
  @JoinColumn(name = "class_section_id")
  @NotNull
  private ClassSection classSection;

  @NotNull
  private int session;

  @ManyToOne
  @JoinColumn(name = "teacher_id")
  @NotNull
  private Teacher teacher;

  @NotNull
  @Enumerated(EnumType.STRING)
  private DayOfWeek day;

  @NotNull
  @Column(name = "start_time")
  private LocalTime start;

  @NotNull
  @Enumerated(EnumType.STRING)
  private MoveRequestStatus status = MoveRequestStatus.OPEN;

  @NotNull
  private LocalDateTime createdAt;

  private LocalDateTime resolvedAt;

  protected MoveRequest() {
  }

  public MoveRequest(Schedule schedule, ScheduleEntry entry, Teacher teacher) {
    this.academicYear = schedule.getAcademicYear();
    this.semester = schedule.getSemester();
    this.classSection = entry.getClassSection();
    this.session = entry.getSession();
    this.teacher = teacher;
    this.day = entry.getDay();
    this.start = entry.getStart();
    this.createdAt = LocalDateTime.now();
  }

  public Long getId() {
    return id;
  }

  public AcademicYear getAcademicYear() {
    return academicYear;
  }

  public int getSemester() {
    return semester;
  }

  public ClassSection getClassSection() {
    return classSection;
  }

  public int getSession() {
    return session;
  }

  public Teacher getTeacher() {
    return teacher;
  }

  public DayOfWeek getDay() {
    return day;
  }

  public LocalTime getStart() {
    return start;
  }

  public MoveRequestStatus getStatus() {
    return status;
  }

  public LocalDateTime getCreatedAt() {
    return createdAt;
  }

  public LocalDateTime getResolvedAt() {
    return resolvedAt;
  }

  public void accept() {
    resolve(MoveRequestStatus.ACCEPTED);
  }

  public void reject() {
    resolve(MoveRequestStatus.REJECTED);
  }

  // a new timetable took the session off the teacher's slots
  public void outdate() {
    resolve(MoveRequestStatus.OUTDATED);
  }

  // a new timetable moved the session, but it still falls on the teacher's slots
  public void movedTo(DayOfWeek newDay, LocalTime newStart) {
    this.day = newDay;
    this.start = newStart;
  }

  // decided once: someone else may have answered it in the meantime
  private void resolve(MoveRequestStatus decision) {
    if (status != MoveRequestStatus.OPEN) {
      throw new StudyMatchException(ErrorCode.MOVE_REQUEST_CLOSED);
    }
    status = decision;
    resolvedAt = LocalDateTime.now();
  }

}
