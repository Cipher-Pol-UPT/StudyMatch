package com.studymatch.controllers;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.studymatch.dtos.ScheduleDTO;
import com.studymatch.dtos.ScheduleGenerationDTO;
import com.studymatch.dtos.ScheduleProblemDTO;
import com.studymatch.enums.ScheduleStatus;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.ErrorCodes;
import com.studymatch.services.ScheduleService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/academic-years/{startYear}/semesters/{semester}/schedule")
@PreAuthorize("hasRole('STAFF')")
@Tag(name = "Schedule", description = "Generate a semester's timetable and review the draft (#345)")
public class ScheduleController {

  private final ScheduleService scheduleService;

  public ScheduleController(ScheduleService scheduleService) {
    this.scheduleService = scheduleService;
  }

  @GetMapping("check")
  @Operation(summary = "What stops the semester's timetable, empty when Generate can start")
  @ErrorCodes({ ErrorCode.NOT_FOUND, ErrorCode.ACADEMIC_YEAR_NOT_CURRENT, ErrorCode.SEMESTER_DATES_MISSING,
      ErrorCode.NOTHING_TO_SCHEDULE })
  public ResponseEntity<List<ScheduleProblemDTO>> check(@PathVariable int startYear, @PathVariable int semester) {
    return ResponseEntity.ok(scheduleService.check(startYear, semester));
  }

  // seconds left out is the default limit; Try again sends the run's nextSeconds
  @PostMapping("generations")
  @Operation(summary = "Start the solver in the background, the draft replaces the semester's draft when it's done")
  @ErrorCodes({ ErrorCode.NOT_FOUND, ErrorCode.ACADEMIC_YEAR_NOT_CURRENT, ErrorCode.SEMESTER_DATES_MISSING,
      ErrorCode.NOTHING_TO_SCHEDULE, ErrorCode.SCHEDULE_NOT_READY, ErrorCode.SCHEDULE_ALREADY_GENERATING,
      ErrorCode.INVALID_SCHEDULE_SECONDS })
  public ResponseEntity<ScheduleGenerationDTO> generate(@PathVariable int startYear, @PathVariable int semester,
      @RequestParam(required = false) Integer seconds) {
    return ResponseEntity.status(HttpStatus.ACCEPTED).body(scheduleService.generate(startYear, semester, seconds));
  }

  @GetMapping("generations/latest")
  @Operation(summary = "The semester's latest run, to pick it up again after leaving the page")
  @ErrorCodes({ ErrorCode.NOT_FOUND })
  public ResponseEntity<ScheduleGenerationDTO> latestGeneration(@PathVariable int startYear,
      @PathVariable int semester) {
    return ResponseEntity.ok(scheduleService.latestGeneration(startYear, semester));
  }

  @GetMapping("generations/{id}")
  @Operation(summary = "A run's status, asked for every few seconds while it's running")
  @ErrorCodes({ ErrorCode.NOT_FOUND })
  public ResponseEntity<ScheduleGenerationDTO> getGeneration(@PathVariable int startYear, @PathVariable int semester,
      @PathVariable UUID id) {
    return ResponseEntity.ok(scheduleService.getGeneration(startYear, semester, id));
  }

  @GetMapping
  @Operation(summary = "The semester's draft or published timetable with its penalty")
  @ErrorCodes({ ErrorCode.NOT_FOUND })
  public ResponseEntity<ScheduleDTO> getSchedule(@PathVariable int startYear, @PathVariable int semester,
      @RequestParam(defaultValue = "DRAFT") ScheduleStatus status) {
    return ResponseEntity.ok(scheduleService.getSchedule(startYear, semester, status));
  }

  // the page asks for confirmation first, cancelling keeps the draft
  @PostMapping("publish")
  @Operation(summary = "Publish the draft, replacing the published timetable. The semester's upcoming lessons are "
      + "made again from it and the teachers and students of the classes that changed are notified")
  @ErrorCodes({ ErrorCode.NOT_FOUND, ErrorCode.ACADEMIC_YEAR_NOT_CURRENT, ErrorCode.NO_DRAFT_SCHEDULE })
  public ResponseEntity<Void> publish(@PathVariable int startYear, @PathVariable int semester) {
    scheduleService.publish(startYear, semester);
    return ResponseEntity.noContent().build();
  }

}
