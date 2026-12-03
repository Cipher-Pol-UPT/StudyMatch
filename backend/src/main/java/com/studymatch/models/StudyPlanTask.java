package com.studymatch.models;

import java.time.Instant;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

@Entity
@Table(indexes = @Index(columnList = "student_number, planned_for"))
public class StudyPlanTask {

  public static final int MAX_TITLE_LENGTH = 160;

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "student_number", nullable = false)
  private Long studentNumber;

  @Column(nullable = false, length = MAX_TITLE_LENGTH)
  private String title;

  @Column(name = "planned_for", nullable = false)
  private LocalDate plannedFor;

  private Instant completedAt;

  protected StudyPlanTask() {
  }

  public StudyPlanTask(Long studentNumber, String title, LocalDate plannedFor) {
    this.studentNumber = studentNumber;
    this.title = title.strip();
    this.plannedFor = plannedFor;
  }

  public Long getId() {
    return id;
  }

  public String getTitle() {
    return title;
  }

  public LocalDate getPlannedFor() {
    return plannedFor;
  }

  public Instant getCompletedAt() {
    return completedAt;
  }

  public boolean complete(Instant at) {
    if (completedAt != null) {
      return false;
    }
    completedAt = at;
    return true;
  }
}
