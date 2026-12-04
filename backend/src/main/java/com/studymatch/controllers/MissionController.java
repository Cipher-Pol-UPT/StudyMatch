package com.studymatch.controllers;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.studymatch.dtos.MissionProgressDTO;
import com.studymatch.services.CoinTransactionService;
import com.studymatch.services.MissionService;
import com.studymatch.services.UserService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/students/me")
@PreAuthorize("hasRole('STUDENT')")
@Tag(name = "Missions", description = "Student missions, coin balance")
public class MissionController {

  public record CoinBalanceDTO(long balance) {
  }

  private final MissionService missions;
  private final CoinTransactionService ledger;
  private final UserService users;

  public MissionController(MissionService missions, CoinTransactionService ledger, UserService users) {
    this.missions = missions;
    this.ledger = ledger;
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
    return new CoinBalanceDTO(ledger.balance(studentNumber(authentication)));
  }

  private Long studentNumber(Authentication authentication) {
    return users.getByInstitutionalEmail(authentication.getName()).getNumber();
  }
}
