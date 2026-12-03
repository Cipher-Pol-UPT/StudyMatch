package com.studymatch.dtos;

import java.time.Instant;
import java.time.LocalDate;

import com.studymatch.models.StudyPlanTask;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record StudyPlanTaskDTO(Long id, String title, LocalDate plannedFor, Instant completedAt) {

  public record CreateRequest(@NotBlank @Size(max = StudyPlanTask.MAX_TITLE_LENGTH) String title,
      @NotNull LocalDate plannedFor) {
  }

  public static StudyPlanTaskDTO from(StudyPlanTask task) {
    return new StudyPlanTaskDTO(task.getId(), task.getTitle(), task.getPlannedFor(), task.getCompletedAt());
  }
}
