package com.studymatch.models;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotNull;

@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = { "class_section_id", "starts_at" }))
public class Lesson {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne
  @JoinColumn(name = "class_section_id")
  @NotNull
  private ClassSection classSection;

  @NotNull
  @Column(name = "starts_at")
  private LocalDateTime startsAt;

  // Timetabled lessons and seeded history have these. A lesson made for attendance (#38) doesn't.
  @Column(name = "ends_at")
  private LocalDateTime endsAt;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "room_id")
  private Room room;

  // a published lesson exists before anyone takes its attendance, so existing isn't enough
  // the class's weekly session it's for, its index in the subject's plan (#338). null for one made for attendance,
  // so moving one session (#349) only touches that session's lessons
  private Integer session;

  @Column(name = "attendance_registered", nullable = false, columnDefinition = "boolean default false")
  private boolean attendanceRegistered;

  protected Lesson() {
  }

  public Lesson(ClassSection classSection, LocalDateTime startsAt) {
    this.classSection = classSection;
    this.startsAt = startsAt;
  }

  public Lesson(ClassSection classSection, LocalDateTime startsAt, LocalDateTime endsAt, Room room, int session) {
    this(classSection, startsAt);
    this.endsAt = endsAt;
    this.room = room;
    this.session = session;
  }

  public Long getId() {
    return id;
  }

  public ClassSection getClassSection() {
    return classSection;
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

  public Integer getSession() {
    return session;
  }

  // A timetable lesson has a session; seeded history and the ones made for attendance don't, so only the former
  // stays on the timetable when its attendance record is cleared.
  public boolean isPublished() {
    return session != null;
  }

  public boolean isAttendanceRegistered() {
    return attendanceRegistered;
  }

  public void registerAttendance() {
    attendanceRegistered = true;
  }

  public void clearAttendance() {
    attendanceRegistered = false;
  }

}
