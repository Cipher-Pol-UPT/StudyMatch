package com.studymatch.models;

import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotNull;

// one item in one day's store (#550). The day's items are picked at random the first time someone opens the store
// that day and kept, so everyone sees the same ones all day and a change to the catalogue doesn't reshuffle them
@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = { "day", "item_id" }))
public class StoreOffer {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  // a Lisbon day, like the missions'
  @NotNull
  @Column(nullable = false)
  private LocalDate day;

  @ManyToOne
  @JoinColumn(name = "item_id", nullable = false)
  @NotNull
  private StoreItem item;

  protected StoreOffer() {
  }

  public StoreOffer(LocalDate day, StoreItem item) {
    this.day = day;
    this.item = item;
  }

  public Long getId() {
    return id;
  }

  public LocalDate getDay() {
    return day;
  }

  public StoreItem getItem() {
    return item;
  }

}
