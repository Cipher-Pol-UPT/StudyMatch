package com.studymatch.models;

import java.util.EnumSet;
import java.util.Set;

import com.studymatch.enums.Sticker;
import com.studymatch.enums.StoreItemKind;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// something the store sells (#550), bought with coins and kept for good. The catalogue is rows of this table, which
// data.sql fills; the frontend draws each item by its code. One that's taken out is made inactive, so whoever bought
// it keeps it and the daily store stops picking it
@Entity
public class StoreItem {

  public static final int MAX_CODE_LENGTH = 50;

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @NotBlank
  @Size(max = MAX_CODE_LENGTH)
  @Column(unique = true, nullable = false, length = MAX_CODE_LENGTH)
  private String code;

  @Enumerated(EnumType.STRING)
  @NotNull
  @Column(nullable = false)
  private StoreItemKind kind;

  @Min(1)
  @Column(nullable = false)
  private int price;

  @Column(nullable = false)
  private boolean active = true;

  // a sticker item's stickers, one or a pack, and none for the other kinds. A sticker some item sells is only for
  // whoever bought it, the rest stay free for everyone
  @ElementCollection
  @CollectionTable(name = "store_item_stickers", joinColumns = @JoinColumn(name = "store_item_id"))
  @Enumerated(EnumType.STRING)
  @Column(name = "sticker", length = Sticker.MAX_NAME_LENGTH, nullable = false)
  private Set<Sticker> stickers = EnumSet.noneOf(Sticker.class);

  protected StoreItem() {
  }

  public StoreItem(String code, StoreItemKind kind, int price, Set<Sticker> stickers) {
    if (price < 1) {
      throw new IllegalArgumentException("an item costs at least 1 coin");
    }
    if ((kind == StoreItemKind.STICKER) == stickers.isEmpty()) {
      throw new IllegalArgumentException("a sticker item has stickers, and only a sticker item has them");
    }
    this.code = code;
    this.kind = kind;
    this.price = price;
    this.stickers.addAll(stickers);
  }

  public void deactivate() {
    this.active = false;
  }

  public Long getId() {
    return id;
  }

  public String getCode() {
    return code;
  }

  public StoreItemKind getKind() {
    return kind;
  }

  public int getPrice() {
    return price;
  }

  public boolean isActive() {
    return active;
  }

  public Set<Sticker> getStickers() {
    return stickers.isEmpty() ? Set.of() : Set.copyOf(stickers);
  }

}
