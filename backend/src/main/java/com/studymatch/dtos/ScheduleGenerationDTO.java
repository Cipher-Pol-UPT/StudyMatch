package com.studymatch.dtos;

import java.time.LocalDateTime;
import java.util.UUID;

import com.studymatch.enums.GenerationStatus;
import com.studymatch.exceptions.ErrorCode;

// one run of the solver, asked for every few seconds while it's RUNNING. error is NO_SCHEDULE_IN_TIME or
// SCHEDULE_GENERATION_FAILED when FAILED, and nextSeconds the limit Try again uses, null at the maximum
public record ScheduleGenerationDTO(UUID id, int startYear, int semester, GenerationStatus status, int seconds,
    LocalDateTime startedAt, LocalDateTime finishedAt, ErrorCode error, Integer nextSeconds) {

  public static ScheduleGenerationDTO running(int startYear, int semester, int seconds, LocalDateTime now) {
    return new ScheduleGenerationDTO(UUID.randomUUID(), startYear, semester, GenerationStatus.RUNNING, seconds, now,
        null, null, null);
  }

  public ScheduleGenerationDTO done(LocalDateTime now) {
    return new ScheduleGenerationDTO(id, startYear, semester, GenerationStatus.DONE, seconds, startedAt, now, null,
        null);
  }

  public ScheduleGenerationDTO failed(ErrorCode code, Integer next, LocalDateTime now) {
    return new ScheduleGenerationDTO(id, startYear, semester, GenerationStatus.FAILED, seconds, startedAt, now, code,
        next);
  }

  public boolean isRunning() {
    return status == GenerationStatus.RUNNING;
  }

}
