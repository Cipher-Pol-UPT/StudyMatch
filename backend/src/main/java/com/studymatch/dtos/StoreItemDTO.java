package com.studymatch.dtos;

import java.util.Set;

import com.studymatch.enums.Sticker;
import com.studymatch.enums.StoreItemKind;
import com.studymatch.models.StoreItem;

// an item of today's store (#550), owned if the viewer already bought it. stickers is empty unless it's a sticker item
public record StoreItemDTO(Long id, String code, StoreItemKind kind, int price, Set<Sticker> stickers, boolean owned) {

  public static StoreItemDTO from(StoreItem item, boolean owned) {
    return new StoreItemDTO(item.getId(), item.getCode(), item.getKind(), item.getPrice(), item.getStickers(), owned);
  }

}
