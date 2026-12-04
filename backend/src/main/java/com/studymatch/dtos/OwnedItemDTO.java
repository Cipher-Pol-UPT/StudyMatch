package com.studymatch.dtos;

import java.time.Instant;
import java.util.Set;

import com.studymatch.enums.Sticker;
import com.studymatch.enums.StoreItemKind;
import com.studymatch.models.Purchase;
import com.studymatch.models.StoreItem;

// an item a student bought (#550) and whether they wear it. A sticker item is never worn, its stickers are to send
public record OwnedItemDTO(Long id, String code, StoreItemKind kind, Set<Sticker> stickers, boolean worn,
    Instant boughtAt) {

  public static OwnedItemDTO from(Purchase purchase, boolean worn) {
    StoreItem item = purchase.getItem();
    return new OwnedItemDTO(item.getId(), item.getCode(), item.getKind(), item.getStickers(), worn,
        purchase.getBoughtAt());
  }

}
