package com.studymatch.controllers;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.studymatch.dtos.MoveDecisionDTO;
import com.studymatch.dtos.MoveOptionDTO;
import com.studymatch.dtos.MoveRequestDTO;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.ErrorCodes;
import com.studymatch.services.MoveRequestService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/academic-years/{startYear}/semesters/{semester}/schedule/move-requests")
@PreAuthorize("hasRole('STAFF')")
@Tag(name = "Move a class", description = "Classes a teacher can no longer give at their published time (#349)")
public class MoveRequestController {

  private final MoveRequestService moveRequestService;

  public MoveRequestController(MoveRequestService moveRequestService) {
    this.moveRequestService = moveRequestService;
  }

  @GetMapping
  @Operation(summary = "The semester's open move requests, oldest first")
  @ErrorCodes(ErrorCode.NOT_FOUND)
  public ResponseEntity<List<MoveRequestDTO>> listOpen(@PathVariable int startYear, @PathVariable int semester) {
    return ResponseEntity.ok(moveRequestService.listOpen(startYear, semester));
  }

  @GetMapping("/{id}/options")
  @Operation(summary = "Up to three days, starts and rooms the session can move to with everything else where it "
      + "is, the lowest penalty first. Empty when nothing fits")
  @ErrorCodes({ ErrorCode.NOT_FOUND, ErrorCode.MOVE_REQUEST_CLOSED, ErrorCode.MOVE_OPTION_INVALID })
  public ResponseEntity<List<MoveOptionDTO>> options(@PathVariable int startYear, @PathVariable int semester,
      @PathVariable Long id) {
    return ResponseEntity.ok(moveRequestService.options(startYear, semester, id));
  }

  @PostMapping("/{id}/accept")
  @Operation(summary = "Move the session to one of the options, and its upcoming lessons without attendance. The "
      + "teacher and the class's students are told")
  @ErrorCodes({ ErrorCode.NOT_FOUND, ErrorCode.MOVE_REQUEST_CLOSED, ErrorCode.MOVE_OPTION_INVALID })
  public ResponseEntity<MoveRequestDTO> accept(@PathVariable int startYear, @PathVariable int semester,
      @PathVariable Long id, @Valid @RequestBody MoveDecisionDTO decision) {
    return ResponseEntity.ok(moveRequestService.accept(startYear, semester, id, decision));
  }

  @PostMapping("/{id}/reject")
  @Operation(summary = "Keep the class where it is. The teacher is told")
  @ErrorCodes({ ErrorCode.NOT_FOUND, ErrorCode.MOVE_REQUEST_CLOSED })
  public ResponseEntity<MoveRequestDTO> reject(@PathVariable int startYear, @PathVariable int semester,
      @PathVariable Long id) {
    return ResponseEntity.ok(moveRequestService.reject(startYear, semester, id));
  }

}
