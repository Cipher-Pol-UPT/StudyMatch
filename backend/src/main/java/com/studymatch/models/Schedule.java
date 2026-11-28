package com.studymatch.models;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import com.studymatch.enums.ScheduleStatus;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotNull;

// a semester's timetable (#345): at most one draft and one published, generating again only replaces the draft.
// days and gaps are the solver's penalty, lower is better
@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = { "academic_year", "semester", "status" }))
public class Schedule {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "academic_year")
  @NotNull
  private AcademicYear academicYear;

  private int semester;

  @Enumerated(EnumType.STRING)
  @NotNull
  private ScheduleStatus status;

  private int days;

  private int gaps;

  private int seconds;

  @NotNull
  private LocalDateTime generatedAt;

  @ElementCollection
  @CollectionTable(name = "schedule_entry")
  private List<ScheduleEntry> entries = new ArrayList<>();

  protected Schedule() {
  }

  public Schedule(AcademicYear academicYear, int semester, int days, int gaps, int seconds,
      LocalDateTime generatedAt, List<ScheduleEntry> entries) {
    this.academicYear = academicYear;
    this.semester = semester;
    this.status = ScheduleStatus.DRAFT;
    this.days = days;
    this.gaps = gaps;
    this.seconds = seconds;
    this.generatedAt = generatedAt;
    this.entries.addAll(entries);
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

  public ScheduleStatus getStatus() {
    return status;
  }

  public int getDays() {
    return days;
  }

  public int getGaps() {
    return gaps;
  }

  public int getSeconds() {
    return seconds;
  }

  public LocalDateTime getGeneratedAt() {
    return generatedAt;
  }

  public List<ScheduleEntry> getEntries() {
    return Collections.unmodifiableList(entries);
  }

  // publish schedule (#347) also creates the lessons
  public void publish() {
    status = ScheduleStatus.PUBLISHED;
  }

}
