package com.studymatch.models;

import java.time.DayOfWeek;
import java.time.LocalTime;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.validation.constraints.NotNull;

// one weekly session of a class in a schedule: session is its index in the subject's weekly plan (#338)
@Embeddable
public class ScheduleEntry {

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "class_section_id")
  @NotNull
  private ClassSection classSection;

  private int session;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "room_id")
  @NotNull
  private Room room;

  @Enumerated(EnumType.STRING)
  @NotNull
  private DayOfWeek day;

  @Column(name = "start_time")
  @NotNull
  private LocalTime start;

  @Column(name = "end_time")
  @NotNull
  private LocalTime end;

  protected ScheduleEntry() {
  }

  public ScheduleEntry(ClassSection classSection, int session, Room room, DayOfWeek day, LocalTime start,
      LocalTime end) {
    this.classSection = classSection;
    this.session = session;
    this.room = room;
    this.day = day;
    this.start = start;
    this.end = end;
  }

  public ClassSection getClassSection() {
    return classSection;
  }

  public int getSession() {
    return session;
  }

  public Room getRoom() {
    return room;
  }

  public DayOfWeek getDay() {
    return day;
  }

  public LocalTime getStart() {
    return start;
  }

  public LocalTime getEnd() {
    return end;
  }

  // Move a Class (#349): the same session at another time and room
  public void moveTo(Room room, DayOfWeek day, LocalTime start, LocalTime end) {
    this.room = room;
    this.day = day;
    this.start = start;
    this.end = end;
  }

}
