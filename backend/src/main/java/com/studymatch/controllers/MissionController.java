package com.studymatch.controllers;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.studymatch.dtos.MissionProgressDTO;
import com.studymatch.dtos.StudyPlanTaskDTO;
import com.studymatch.dtos.StudyPlanTaskDTO.CreateRequest;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.ErrorCodes;
import com.studymatch.services.MissionService;
import com.studymatch.services.StudyPlanService;
import com.studymatch.services.UserService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/students/me")
@PreAuthorize("hasRole('STUDENT')")
@Tag(name = "Missions", description = "Student missions, coin balance and study plan")
public class MissionController {

  public record CoinBalanceDTO(long balance) {
  }

  private final MissionService missions;
  private final StudyPlanService studyPlan;
  private final UserService users;

  public MissionController(MissionService missions, StudyPlanService studyPlan, UserService users) {
    this.missions = missions;
    this.studyPlan = studyPlan;
    this.users = users;
  }

  @GetMapping("/missions")
  @Operation(summary = "Your missions, coin rewards and progress in the current periods")
  public List<MissionProgressDTO> list(Authentication authentication) {
    return missions.list(studentNumber(authentication));
  }

  @GetMapping("/coins")
  @Operation(summary = "Your current coin balance")
  public CoinBalanceDTO balance(Authentication authentication) {
    return new CoinBalanceDTO(missions.balance(studentNumber(authentication)));
  }

  @GetMapping("/study-plan")
  @Operation(summary = "Your study tasks with their planned dates and completion times")
  public List<StudyPlanTaskDTO> tasks(Authentication authentication) {
    return studyPlan.list(studentNumber(authentication));
  }

  @PostMapping("/study-plan")
  @Operation(summary = "Add a private study task planned for today or a later date")
  @ErrorCodes(ErrorCode.VALIDATION_FAILED)
  public ResponseEntity<StudyPlanTaskDTO> addTask(@Valid @RequestBody CreateRequest request,
      Authentication authentication) {
    return ResponseEntity.status(HttpStatus.CREATED).body(studyPlan.create(studentNumber(authentication), request));
  }

  @PutMapping("/study-plan/{id}/completion")
  @Operation(summary = "Complete one of your study tasks. Repeating the request leaves the original completion time")
  @ErrorCodes(ErrorCode.NOT_FOUND)
  public StudyPlanTaskDTO completeTask(@PathVariable Long id, Authentication authentication) {
    return studyPlan.complete(studentNumber(authentication), id);
  }

  private Long studentNumber(Authentication authentication) {
    return users.getByInstitutionalEmail(authentication.getName()).getNumber();
  }
}
