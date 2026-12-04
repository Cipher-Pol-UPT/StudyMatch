package com.studymatch.models;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import java.util.Map;
import java.util.Set;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.studymatch.enums.Sticker;
import com.studymatch.enums.StoreItemKind;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

class StoreItemTest {

  private static StoreItem item(long id, String code, StoreItemKind kind) {
    StoreItem item = new StoreItem(code, kind, 50, kind == StoreItemKind.STICKER ? Set.of(Sticker.SANTA) : Set.of());
    ReflectionTestUtils.setField(item, "id", id);
    return item;
  }

  // the catalogue

  @Test
  @DisplayName("A sticker item has its stickers and the other kinds have none")
  void stickerItemHasStickers() {
    // Act
    StoreItem pack = new StoreItem("PACK", StoreItemKind.STICKER, 30, Set.of(Sticker.SANTA, Sticker.GIFT));

    // Assert
    assertEquals(Set.of(Sticker.SANTA, Sticker.GIFT), pack.getStickers());
    assertTrue(pack.isActive());
    assertThrows(IllegalArgumentException.class, () -> new StoreItem("EMPTY", StoreItemKind.STICKER, 30, Set.of()));
    assertThrows(IllegalArgumentException.class,
        () -> new StoreItem("FRAME", StoreItemKind.FRAME, 30, Set.of(Sticker.SANTA)));
  }

  @Test
  @DisplayName("An item costs at least 1 coin")
  void itemCostsAtLeastOneCoin() {
    // Act + Assert
    assertThrows(IllegalArgumentException.class, () -> new StoreItem("FREE", StoreItemKind.TITLE, 0, Set.of()));
  }

  @Test
  @DisplayName("A purchase keeps the price it was bought at")
  void purchaseKeepsItsPrice() {
    // Arrange
    StoreItem title = new StoreItem("TITLE", StoreItemKind.TITLE, 75, Set.of());
    Instant now = Instant.parse("2026-12-04T12:00:00Z");

    // Act
    Purchase purchase = new Purchase(ModelTestData.student("Test Student"), title, now);

    // Assert
    assertEquals(75, purchase.getPrice());
    assertEquals(now, purchase.getBoughtAt());
  }

  // wearing

  @Test
  @DisplayName("A student wears one of each kind: a second frame replaces the first, a title goes next to it")
  void wearsOneOfEachKind() {
    // Arrange
    Student student = ModelTestData.student("Test Student");

    // Act
    student.wear(item(1, "FRAME_A", StoreItemKind.FRAME));
    student.wear(item(2, "TITLE_A", StoreItemKind.TITLE));
    student.wear(item(3, "FRAME_B", StoreItemKind.FRAME));

    // Assert
    assertEquals(Map.of(StoreItemKind.FRAME, "FRAME_B", StoreItemKind.TITLE, "TITLE_A"), student.getWearing());
  }

  @Test
  @DisplayName("Taking off removes only that item, and taking off one that isn't worn changes nothing")
  void takesOffOneItem() {
    // Arrange
    Student student = ModelTestData.student("Test Student");
    StoreItem frame = item(1, "FRAME_A", StoreItemKind.FRAME);
    student.wear(frame);
    student.wear(item(2, "TITLE_A", StoreItemKind.TITLE));

    // Act
    student.takeOff(frame);
    student.takeOff(item(3, "FRAME_B", StoreItemKind.FRAME));

    // Assert
    assertEquals(Map.of(StoreItemKind.TITLE, "TITLE_A"), student.getWearing());
  }

  @Test
  @DisplayName("A sticker item can't be worn")
  void stickerIsNotWearable() {
    // Arrange
    Student student = ModelTestData.student("Test Student");

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class,
        () -> student.wear(item(4, "PACK", StoreItemKind.STICKER)));

    // Assert
    assertEquals(ErrorCode.ITEM_NOT_WEARABLE, e.getCode());
    assertEquals(Map.of("item", 4L), e.getParams());
    assertTrue(student.getWearing().isEmpty());
  }

  @Test
  @DisplayName("Only students wear store items")
  void nobodyElseWears() {
    // Act + Assert
    assertTrue(new Teacher("t@example.com", "t@studymatch.com", "Test Teacher", "hash").getWearing().isEmpty());
    assertFalse(StoreItemKind.STICKER.isWearable());
  }

}
