package com.studymatch.controllers;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.studymatch.dtos.OwnedItemDTO;
import com.studymatch.enums.StoreItemKind;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.ErrorCodes;
import com.studymatch.models.Student;
import com.studymatch.services.PurchaseService;
import com.studymatch.services.UserService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/students/me/items")
@PreAuthorize("hasRole('STUDENT')")
@Tag(name = "Store", description = "Today's store, bought with the coins from missions (#550)")
public class PurchaseController {

  private final PurchaseService purchaseService;
  private final UserService userService;

  public PurchaseController(PurchaseService purchaseService, UserService userService) {
    this.purchaseService = purchaseService;
    this.userService = userService;
  }

  @GetMapping
  @Operation(summary = "Every store item you bought, newest first, each with whether you wear it")
  public ResponseEntity<List<OwnedItemDTO>> listMine(Authentication authentication) {
    return ResponseEntity.ok(purchaseService.listOwned(me(authentication)));
  }

  @PutMapping("/{itemId}/worn")
  @Operation(summary = "Wear an item you own, in place of the one of its kind you had on. The answer is what you "
      + "wear now, each kind's code")
  @ErrorCodes({ ErrorCode.ITEM_NOT_OWNED, ErrorCode.ITEM_NOT_WEARABLE })
  public ResponseEntity<Map<StoreItemKind, String>> wear(@PathVariable Long itemId, Authentication authentication) {
    return ResponseEntity.ok(purchaseService.wear(me(authentication).getNumber(), itemId));
  }

  @DeleteMapping("/{itemId}/worn")
  @Operation(summary = "Take off an item you own; nothing changes if you weren't wearing it. The answer is what you "
      + "wear now")
  @ErrorCodes(ErrorCode.ITEM_NOT_OWNED)
  public ResponseEntity<Map<StoreItemKind, String>> takeOff(@PathVariable Long itemId,
      Authentication authentication) {
    return ResponseEntity.ok(purchaseService.takeOff(me(authentication).getNumber(), itemId));
  }

  private Student me(Authentication authentication) {
    return (Student) userService.getByInstitutionalEmail(authentication.getName());
  }

}
