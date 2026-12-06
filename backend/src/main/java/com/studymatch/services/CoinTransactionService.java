package com.studymatch.services;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.enums.Mission;
import com.studymatch.models.CoinTransaction;
import com.studymatch.repositories.CoinTransactionRepository;

@Service
public class CoinTransactionService {

  private final CoinTransactionRepository ledger;
  private final StudentService students;
  private final Clock clock;

  public CoinTransactionService(CoinTransactionRepository ledger, StudentService students, Clock missionClock) {
    this.ledger = ledger;
    this.students = students;
    this.clock = missionClock;
  }

  @Transactional(readOnly = true)
  public long balance(Long studentNumber) {
    return ledger.balance(studentNumber);
  }

  // The mission service already holds the student's wallet lock while it updates progress.
  @Transactional(propagation = Propagation.MANDATORY)
  public void awardMission(Long studentNumber, Mission mission, LocalDate period, Instant at) {
    String reference = "mission:" + mission.name() + ":" + period;
    ledger.save(new CoinTransaction(studentNumber, mission.coins(), reference, at));
  }

  // The store calls this with its persisted purchase ID in the purchase transaction.
  @Transactional(propagation = Propagation.MANDATORY)
  public boolean spendForPurchase(Long studentNumber, Long purchaseId, int coins) {
    if (coins <= 0 || purchaseId == null || purchaseId <= 0) {
      throw new IllegalArgumentException("Expected a positive coin amount and a persisted purchase ID");
    }
    students.lockForCoinUpdate(studentNumber);
    String reference = "purchase:" + purchaseId;
    var existing = ledger.findByStudentNumberAndReference(studentNumber, reference);
    if (existing.isPresent()) {
      if (existing.get().getAmount() != -coins) {
        throw new IllegalArgumentException("This purchase already has a different debit");
      }
      return true;
    }
    if (ledger.balance(studentNumber) < coins) {
      return false;
    }
    ledger.save(new CoinTransaction(studentNumber, -coins, reference, clock.instant()));
    return true;
  }
}
