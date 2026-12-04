package com.studymatch.models;

import java.time.Instant;

import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

// a store item a student bought (#550), theirs for good. The unique key means an item is bought only once, and its
// id is the ledger's reference for the coins it took
@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = { "student_id", "item_id" }))
public class Purchase {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  // the database deletes it with the student
  @ManyToOne
  @JoinColumn(name = "student_id", nullable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  @NotNull
  private Student student;

  @ManyToOne
  @JoinColumn(name = "item_id", nullable = false)
  @NotNull
  private StoreItem item;

  // what it cost that day, the catalogue's price can change later
  @Min(1)
  @Column(nullable = false)
  private int price;

  @NotNull
  @Column(nullable = false)
  private Instant boughtAt;

  protected Purchase() {
  }

  public Purchase(Student student, StoreItem item, Instant boughtAt) {
    this.student = student;
    this.item = item;
    this.price = item.getPrice();
    this.boughtAt = boughtAt;
  }

  public Long getId() {
    return id;
  }

  public Student getStudent() {
    return student;
  }

  public StoreItem getItem() {
    return item;
  }

  public int getPrice() {
    return price;
  }

  public Instant getBoughtAt() {
    return boughtAt;
  }

}
