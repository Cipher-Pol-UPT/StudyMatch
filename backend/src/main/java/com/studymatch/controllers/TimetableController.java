package com.studymatch.controllers;

import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.studymatch.dtos.TimetableDTO;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.ErrorCodes;
import com.studymatch.models.Room;
import com.studymatch.services.ClassSectionService;
import com.studymatch.services.EvaluationSessionService;
import com.studymatch.services.LessonService;
import com.studymatch.services.RoomService;
import com.studymatch.services.TeacherService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/timetables")
@Tag(name = "Timetables", description = "A week of the lessons published schedules made (#359)")
public class TimetableController {

  private static final String WEEK = "any day of the week to show, this week when left out";

  private final LessonService lessonService;
  private final EvaluationSessionService evaluationSessionService;
  private final ClassSectionService classSectionService;
  private final TeacherService teacherService;
  private final RoomService roomService;

  public TimetableController(LessonService lessonService, EvaluationSessionService evaluationSessionService,
      ClassSectionService classSectionService, TeacherService teacherService, RoomService roomService) {
    this.lessonService = lessonService;
    this.evaluationSessionService = evaluationSessionService;
    this.classSectionService = classSectionService;
    this.teacherService = teacherService;
    this.roomService = roomService;
  }

  @GetMapping("/subject-editions/{id}/class-sections/{classSection}")
  @PreAuthorize("hasRole('STAFF')")
  @Operation(summary = "A class section's week: each lesson with its subject, teacher, room, start and end")
  @ErrorCodes(ErrorCode.NOT_FOUND)
  public ResponseEntity<TimetableDTO> ofClassSection(@PathVariable Long id, @PathVariable String classSection,
      @Parameter(description = WEEK) @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate week) {
    LocalDate monday = TimetableDTO.mondayOf(week);
    return ResponseEntity.ok(new TimetableDTO(monday,
        lessonService.weekOfClassSection(classSectionService.getClassSection(id, classSection), monday), List.of()));
  }

  @GetMapping("/teachers/{number}")
  @PreAuthorize("hasRole('STAFF')")
  @Operation(summary = "A teacher's week: the lessons of every class they teach")
  @ErrorCodes(ErrorCode.NOT_FOUND)
  public ResponseEntity<TimetableDTO> ofTeacher(@PathVariable Long number,
      @Parameter(description = WEEK) @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate week) {
    LocalDate monday = TimetableDTO.mondayOf(week);
    return ResponseEntity.ok(new TimetableDTO(monday,
        lessonService.weekOfTeacher(teacherService.getTeacher(number), monday), List.of()));
  }

  @GetMapping("/rooms/{id}")
  @PreAuthorize("hasAnyRole('STAFF', 'TEACHER', 'STUDENT')")
  @Operation(summary = "A room's week, also for students and teachers (the campus map): its lessons and evaluation "
      + "sessions, never who's in them")
  @ErrorCodes(ErrorCode.NOT_FOUND)
  public ResponseEntity<TimetableDTO> ofRoom(@PathVariable Long id,
      @Parameter(description = WEEK) @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate week) {
    LocalDate monday = TimetableDTO.mondayOf(week);
    Room room = roomService.getRoom(id);
    return ResponseEntity.ok(new TimetableDTO(monday, lessonService.weekOfRoom(room, monday),
        evaluationSessionService.weekOfRoom(room, monday)));
  }

}
