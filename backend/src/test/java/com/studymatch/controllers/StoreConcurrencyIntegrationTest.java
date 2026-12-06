package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.studymatch.enums.StoreItemKind;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.CoinTransaction;
import com.studymatch.models.Degree;
import com.studymatch.models.StoreItem;
import com.studymatch.models.StoreOffer;
import com.studymatch.models.Student;
import com.studymatch.repositories.CoinTransactionRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.PurchaseRepository;
import com.studymatch.repositories.StoreItemRepository;
import com.studymatch.repositories.StoreOfferRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.services.CoinTransactionService;
import com.studymatch.services.PurchaseService;

import jakarta.persistence.EntityManager;

// the same student buying two items at once from two tabs (#550), with the coins for one. real commits, so it
// cleans up after itself
@SpringBootTest
@ActiveProfiles("test")
class StoreConcurrencyIntegrationTest {

  private static final ZoneId LISBON = ZoneId.of("Europe/Lisbon");
  private static final LocalDate DAY = LocalDate.of(2092, 5, 20);

  // long enough for the other thread to reach the lock and be seen waiting
  private static final long WAITING_MILLIS = 700;

  @Autowired private PurchaseService purchaseService;
  @Autowired private CoinTransactionService coins;
  @Autowired private StudentRepository students;
  @Autowired private DegreeRepository degrees;
  @Autowired private StoreItemRepository items;
  @Autowired private StoreOfferRepository offers;
  @Autowired private PurchaseRepository purchases;
  @Autowired private CoinTransactionRepository ledger;
  @Autowired private EntityManager entityManager;
  @Autowired private PlatformTransactionManager transactionManager;
  @MockitoBean private Clock missionClock;

  private final ExecutorService otherThread = Executors.newSingleThreadExecutor();
  private TransactionTemplate transaction;

  private Degree degree;
  private Student ana;
  private StoreItem frame;
  private StoreItem title;
  private List<StoreOffer> today;

  @BeforeEach
  void setUp() {
    when(missionClock.getZone()).thenReturn(LISBON);
    when(missionClock.instant()).thenReturn(DAY.atTime(12, 0).atZone(LISBON).toInstant());
    transaction = new TransactionTemplate(transactionManager);
    degree = degrees.save(new Degree("IT Concurrent Store Degree", 3));
    ana = students.save(new Student("it.concurrent.store@example.com", "IT Concurrent Store", "hash", degree, 1));
    frame = items.save(new StoreItem("IT_CONCURRENT_FRAME", StoreItemKind.FRAME, 100, Set.of()));
    title = items.save(new StoreItem("IT_CONCURRENT_TITLE", StoreItemKind.TITLE, 100, Set.of()));
    today = offers.saveAll(List.of(new StoreOffer(DAY, frame), new StoreOffer(DAY, title)));
    ledger.save(new CoinTransaction(ana.getNumber(), 150, "test:concurrent", Instant.now()));
  }

  @AfterEach
  void cleanUp() {
    otherThread.shutdownNow();
    transaction.executeWithoutResult(status -> entityManager
        .createNativeQuery("delete from coin_transaction where student_number = :number")
        .setParameter("number", ana.getNumber()).executeUpdate());
    purchases.deleteAll(purchases.findByStudentNumber(ana.getNumber()));
    offers.deleteAll(today);
    items.deleteAll(List.of(frame, title));
    students.deleteById(ana.getNumber());
    degrees.delete(degree);
  }

  @Test
  @DisplayName("Two purchases at once: the second waits for the first, then finds the coins gone and buys nothing")
  void secondPurchaseWaitsThenHasNoCoins() throws Exception {
    // Arrange
    Future<?>[] second = new Future<?>[1];

    // Act - the first is bought but not committed when the second starts
    transaction.executeWithoutResult(status -> {
      purchaseService.buy(ana, frame.getId());
      second[0] = otherThread.submit(() -> purchaseService.buy(ana, title.getId()));
      assertThrows(TimeoutException.class, () -> second[0].get(WAITING_MILLIS, TimeUnit.MILLISECONDS));
    });
    ExecutionException e = assertThrows(ExecutionException.class, () -> second[0].get(5, TimeUnit.SECONDS));

    // Assert
    StudyMatchException refused = assertInstanceOf(StudyMatchException.class, e.getCause());
    assertEquals(ErrorCode.NOT_ENOUGH_COINS, refused.getCode());
    assertEquals(50, coins.balance(ana.getNumber()));
    assertFalse(purchases.existsByStudentNumberAndItemId(ana.getNumber(), title.getId()));
  }

}
