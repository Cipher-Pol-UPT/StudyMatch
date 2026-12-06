package com.studymatch.models;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = { "student_number", "reference" }))
public class CoinTransaction {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "student_number", nullable = false)
  private Long studentNumber;

  @Column(nullable = false)
  private int amount;

  @Column(nullable = false)
  private String reference;

  @Column(nullable = false)
  private Instant recordedAt;

  protected CoinTransaction() {
  }

  public CoinTransaction(Long studentNumber, int amount, String reference, Instant recordedAt) {
    this.studentNumber = studentNumber;
    this.amount = amount;
    this.reference = reference;
    this.recordedAt = recordedAt;
  }

  public int getAmount() {
    return amount;
  }
}
