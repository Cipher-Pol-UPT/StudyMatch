package com.studymatch.models;

import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

import com.studymatch.enums.Mission;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = { "student_number", "mission", "period_start" }))
public class MissionProgress {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "student_number", nullable = false)
  private Long studentNumber;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private Mission mission;

  @Column(name = "period_start", nullable = false)
  private LocalDate periodStart;

  @ElementCollection
  @CollectionTable(name = "mission_progress_days", joinColumns = @JoinColumn(name = "progress_id"))
  @MapKeyColumn(name = "activity_day")
  @Column(name = "activity_count", nullable = false)
  private Map<LocalDate, Integer> days = new HashMap<>();

  private Instant completedAt;

  protected MissionProgress() {
  }

  public MissionProgress(Long studentNumber, Mission mission, LocalDate periodStart) {
    this.studentNumber = studentNumber;
    this.mission = mission;
    this.periodStart = periodStart;
  }

  // True only when this action completes the mission and should award its coins.
  public boolean advance(LocalDate day, Instant at) {
    if (completedAt != null || days.getOrDefault(day, 0) >= mission.perDay()) {
      return false;
    }
    days.merge(day, 1, Integer::sum);
    if (progress() < mission.goal()) {
      return false;
    }
    completedAt = at;
    return true;
  }

  public int progress() {
    return days.values().stream().mapToInt(Integer::intValue).sum();
  }

  public Mission getMission() {
    return mission;
  }

  public LocalDate getPeriodStart() {
    return periodStart;
  }

  public Instant getCompletedAt() {
    return completedAt;
  }
}
