package com.studymatch.services;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.StudyPlanTaskDTO;
import com.studymatch.dtos.StudyPlanTaskDTO.CreateRequest;
import com.studymatch.enums.Mission.Action;
import com.studymatch.events.MissionActivityEvent;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.StudyPlanTask;
import com.studymatch.repositories.StudyPlanTaskRepository;

@Service
public class StudyPlanService {

  private final StudyPlanTaskRepository tasks;
  private final ApplicationEventPublisher events;
  private final Clock clock;

  public StudyPlanService(StudyPlanTaskRepository tasks, ApplicationEventPublisher events, Clock missionClock) {
    this.tasks = tasks;
    this.events = events;
    this.clock = missionClock;
  }

  @Transactional(readOnly = true)
  public List<StudyPlanTaskDTO> list(Long studentNumber) {
    return tasks.findByStudentNumberOrderByPlannedForAscIdAsc(studentNumber).stream().map(StudyPlanTaskDTO::from).toList();
  }

  @Transactional
  public StudyPlanTaskDTO create(Long studentNumber, CreateRequest request) {
    if (request.plannedFor().isBefore(LocalDate.now(clock))) {
      throw new StudyMatchException(ErrorCode.VALIDATION_FAILED);
    }
    StudyPlanTask task = tasks.save(new StudyPlanTask(studentNumber, request.title(), request.plannedFor()));
    events.publishEvent(new MissionActivityEvent(Map.of(studentNumber, Action.TASK_PLANNED), task.getPlannedFor()));
    return StudyPlanTaskDTO.from(task);
  }

  @Transactional
  public StudyPlanTaskDTO complete(Long studentNumber, Long id) {
    StudyPlanTask task = tasks.findByIdAndStudentNumber(id, studentNumber)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
    if (task.complete(clock.instant())) {
      events.publishEvent(new MissionActivityEvent(studentNumber, Action.TASK_COMPLETED));
    }
    return StudyPlanTaskDTO.from(task);
  }
}
