package com.studymatch.controllers;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.studymatch.dtos.PendingTutorRatingDTO;
import com.studymatch.services.RatingService;
import com.studymatch.services.UserService;

import io.swagger.v3.oas.annotations.Operation;

@RestController
@RequestMapping("/ratings/")
public class RatingController {

  private final RatingService ratingService;
  private final UserService userService;

  public RatingController(RatingService ratingService, UserService userService) {
    this.ratingService = ratingService;
    this.userService = userService;
  }

  @GetMapping("pending")
  @PreAuthorize("hasRole('STUDENT')")
  @Operation(summary = "The StudyRooms you attended and can still rate, earliest deadline first")
  public ResponseEntity<List<PendingTutorRatingDTO>> listPending(Authentication authentication) {
    Long studentNumber = userService.getByInstitutionalEmail(authentication.getName()).getNumber();
    return ResponseEntity.ok(ratingService.listPendingRatings(studentNumber));
  }
}
