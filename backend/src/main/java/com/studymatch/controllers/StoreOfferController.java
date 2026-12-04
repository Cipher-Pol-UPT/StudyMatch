package com.studymatch.controllers;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.studymatch.dtos.PurchaseDTO;
import com.studymatch.dtos.StoreDTO;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.ErrorCodes;
import com.studymatch.models.Student;
import com.studymatch.services.PurchaseService;
import com.studymatch.services.UserService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/store/")
@PreAuthorize("hasRole('STUDENT')")
@Tag(name = "Store", description = "Today's store, bought with the coins from missions (#550)")
public class StoreOfferController {

  private final PurchaseService purchaseService;
  private final UserService userService;

  public StoreOfferController(PurchaseService purchaseService, UserService userService) {
    this.purchaseService = purchaseService;
    this.userService = userService;
  }

  @GetMapping
  @Operation(summary = "Today's store, the same for everyone and picked at random once a day: each item with its "
      + "code, kind, price, stickers and whether you own it, cheapest first, and changesAt, the next midnight in "
      + "Lisbon")
  public ResponseEntity<StoreDTO> getStore(Authentication authentication) {
    return ResponseEntity.ok(purchaseService.getStore(me(authentication).getNumber()));
  }

  @PostMapping("{itemId}/purchase")
  @Operation(summary = "Buy an item from today's store, once. It's yours for good, and the answer has it with the "
      + "coins you have left")
  @ErrorCodes({ ErrorCode.NOT_FOUND, ErrorCode.ITEM_NOT_IN_STORE, ErrorCode.ITEM_ALREADY_OWNED,
      ErrorCode.NOT_ENOUGH_COINS })
  public ResponseEntity<PurchaseDTO> buy(@PathVariable Long itemId, Authentication authentication) {
    return ResponseEntity.status(HttpStatus.CREATED).body(purchaseService.buy(me(authentication), itemId));
  }

  private Student me(Authentication authentication) {
    return (Student) userService.getByInstitutionalEmail(authentication.getName());
  }

}
