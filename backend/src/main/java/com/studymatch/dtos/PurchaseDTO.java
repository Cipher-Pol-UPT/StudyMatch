package com.studymatch.dtos;

// what a purchase answers (#550): the item, now theirs, and the coins left
public record PurchaseDTO(OwnedItemDTO item, long balance) {
}
