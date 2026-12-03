package com.studymatch.controllers;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.studymatch.dtos.HomeLayoutDTO;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.ErrorCodes;
import com.studymatch.models.User;
import com.studymatch.services.HomeLayoutService;
import com.studymatch.services.UserService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

// what's on a student's home and in what order, saved on the account so it follows them (#543)
@RestController
@RequestMapping("/users/me/home")
@Tag(name = "Users")
public class HomeLayoutController {

  private final HomeLayoutService homeLayoutService;
  private final UserService userService;

  public HomeLayoutController(HomeLayoutService homeLayoutService, UserService userService) {
    this.homeLayoutService = homeLayoutService;
    this.userService = userService;
  }

  @GetMapping
  @PreAuthorize("hasRole('STUDENT')")
  @Operation(summary = "Every card of your home in your order, each with whether it shows. "
      + "Every card in the default order until you change it, and one added later at the end")
  public ResponseEntity<HomeLayoutDTO> getLayout(Authentication authentication) {
    User user = userService.getByInstitutionalEmail(authentication.getName());
    return ResponseEntity.ok(homeLayoutService.getLayout(user));
  }

  @PutMapping
  @PreAuthorize("hasRole('STUDENT')")
  @Operation(summary = "Save your home: the cards in your order, each with whether it shows. "
      + "The ones left out go at the end and show")
  @ErrorCodes({ ErrorCode.HOME_CARD_REPEATED })
  public ResponseEntity<Void> saveLayout(@Valid @RequestBody HomeLayoutDTO layout, Authentication authentication) {
    User user = userService.getByInstitutionalEmail(authentication.getName());
    homeLayoutService.saveLayout(user, layout);
    return ResponseEntity.noContent().build();
  }

}
