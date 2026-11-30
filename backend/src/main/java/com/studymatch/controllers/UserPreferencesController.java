package com.studymatch.controllers;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.studymatch.dtos.NotificationLevelDTO;
import com.studymatch.dtos.PreferencesDTO;
import com.studymatch.dtos.SwitchRequestDTO;
import com.studymatch.enums.NotificationCategory;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.ErrorCodes;
import com.studymatch.models.User;
import com.studymatch.services.UserPreferencesService;
import com.studymatch.services.UserService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

// one endpoint per preference, so two switches changed at once can't overwrite each other (#458)
@RestController
@RequestMapping("/users/me/preferences")
@Tag(name = "Users")
public class UserPreferencesController {

  private final UserPreferencesService userPreferencesService;
  private final UserService userService;

  public UserPreferencesController(UserPreferencesService userPreferencesService, UserService userService) {
    this.userPreferencesService = userPreferencesService;
    this.userService = userService;
  }

  @GetMapping
  @PreAuthorize("hasAnyRole('STUDENT', 'TEACHER')")
  @Operation(summary = "Your notification categories, your chat level and, for a student, StudyRoom suggestions. "
      + "All on and ALL until you change them")
  public ResponseEntity<PreferencesDTO> getPreferences(Authentication authentication) {
    User user = userService.getByInstitutionalEmail(authentication.getName());
    return ResponseEntity.ok(userPreferencesService.getPreferences(user));
  }

  @PutMapping("notifications/{category}")
  @PreAuthorize("hasAnyRole('STUDENT', 'TEACHER')")
  @Operation(summary = "Turn a category of notifications on or off. Off, they aren't sent, not even later")
  @ErrorCodes({ ErrorCode.PREFERENCE_NOT_FOR_ROLE })
  public ResponseEntity<Void> setCategory(@PathVariable NotificationCategory category,
      @Valid @RequestBody SwitchRequestDTO switchRequest, Authentication authentication) {
    User user = userService.getByInstitutionalEmail(authentication.getName());
    userPreferencesService.setCategory(user, category, switchRequest.on());
    return ResponseEntity.noContent().build();
  }

  @PutMapping("chat-level")
  @PreAuthorize("hasAnyRole('STUDENT', 'TEACHER')")
  @Operation(summary = "The level chats notify you at unless you set one for that chat")
  public ResponseEntity<Void> setChatLevel(@Valid @RequestBody NotificationLevelDTO levelRequest,
      Authentication authentication) {
    User user = userService.getByInstitutionalEmail(authentication.getName());
    userPreferencesService.setChatLevel(user, levelRequest.level());
    return ResponseEntity.noContent().build();
  }

  @PutMapping("study-room-suggestions")
  @PreAuthorize("hasAnyRole('STUDENT', 'TEACHER')")
  @Operation(summary = "Turn StudyRoom suggestions on or off, students only")
  @ErrorCodes({ ErrorCode.PREFERENCE_NOT_FOR_ROLE })
  public ResponseEntity<Void> setStudyRoomSuggestions(@Valid @RequestBody SwitchRequestDTO switchRequest,
      Authentication authentication) {
    User user = userService.getByInstitutionalEmail(authentication.getName());
    userPreferencesService.setStudyRoomSuggestions(user, switchRequest.on());
    return ResponseEntity.noContent().build();
  }

}
