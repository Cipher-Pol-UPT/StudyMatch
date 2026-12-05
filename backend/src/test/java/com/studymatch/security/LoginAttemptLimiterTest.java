package com.studymatch.security;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.function.IntFunction;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

class LoginAttemptLimiterTest {

  private static final String EMAIL = "50003@students.studymatch.com";
  private static final String IP = "203.0.113.7";
  private static final String OTHER_IP = "198.51.100.1";

  private MovingClock clock;
  private LoginAttemptLimiter limiter;

  // a clock the test moves by hand, and whose next read can be held up after it has read the time
  private static final class MovingClock extends Clock {
    private volatile Instant now = Instant.parse("2026-12-05T10:00:00Z");
    private volatile Runnable onNextRead;

    void advance(Duration duration) {
      now = now.plus(duration);
    }

    void holdNextRead(Runnable hold) {
      onNextRead = hold;
    }

    @Override
    public Instant instant() {
      Instant value = now;
      Runnable hold = onNextRead;
      if (hold != null) {
        onNextRead = null;
        hold.run();
      }
      return value;
    }

    @Override
    public ZoneId getZone() {
      return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zone) {
      return this;
    }
  }

  @BeforeEach
  void setUp() {
    clock = new MovingClock();
    limiter = new LoginAttemptLimiter(clock);
  }

  // wrong passwords, each one stays counted
  private void fail(String email, String ip, int times) {
    for (int i = 0; i < times; i++) {
      limiter.failed(limiter.admit(email, ip));
    }
  }

  private Map<String, Object> refused(String email, String ip) {
    StudyMatchException e = assertThrows(StudyMatchException.class, () -> limiter.admit(email, ip));
    assertEquals(ErrorCode.TOO_MANY_LOGIN_ATTEMPTS, e.getCode());
    return e.getParams();
  }

  // starts every attempt at the same moment from its own thread and counts how many got in
  private static int admittedAtOnce(int threads, IntFunction<Callable<Object>> attempt) throws Exception {
    ExecutorService pool = Executors.newFixedThreadPool(threads);
    CountDownLatch start = new CountDownLatch(1);
    try {
      List<Future<Boolean>> results = new ArrayList<>();
      for (int i = 0; i < threads; i++) {
        Callable<Object> call = attempt.apply(i);
        results.add(pool.submit(() -> {
          start.await();
          try {
            call.call();
            return true;
          } catch (StudyMatchException e) {
            return false;
          }
        }));
      }
      start.countDown();
      int admitted = 0;
      for (Future<Boolean> result : results) {
        admitted += Boolean.TRUE.equals(result.get(10, TimeUnit.SECONDS)) ? 1 : 0;
      }
      return admitted;
    } finally {
      pool.shutdownNow();
    }
  }

  @Test
  @DisplayName("5 failed logins are let in, the 6th waits the whole 15 minutes")
  void accountLimit() {
    // Arrange
    fail(EMAIL, IP, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT - 1);

    // Act + Assert
    assertDoesNotThrow(() -> limiter.admit(EMAIL, IP));
    assertEquals(Map.of("retryAfter", 900L, "minutes", 15L), refused(EMAIL, IP));
  }

  @Test
  @DisplayName("The wait is until the oldest failure is 15 minutes old, then logging in works again")
  void waitsForTheOldestFailure() {
    // Arrange - one failure a minute, the oldest is 5 minutes old when the 6th comes in
    for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT; i++) {
      limiter.admit(EMAIL, IP);
      clock.advance(Duration.ofMinutes(1));
    }

    // Act
    Map<String, Object> params = refused(EMAIL, IP);
    clock.advance(Duration.ofMinutes(10));

    // Assert - 15 - 5 minutes = 600 s, and 10 minutes later the oldest has left the window
    assertEquals(Map.of("retryAfter", 600L, "minutes", 10L), params);
    assertDoesNotThrow(() -> limiter.admit(EMAIL, IP));
  }

  @Test
  @DisplayName("A wait that isn't whole seconds or minutes is rounded up, never down to 0")
  void roundsUp() {
    // Arrange
    fail(EMAIL, IP, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT);

    // Act - 14 minutes 59.5 seconds later, half a second is left
    clock.advance(Duration.ofMinutes(14).plusSeconds(59).plusMillis(500));

    // Assert
    assertEquals(Map.of("retryAfter", 1L, "minutes", 1L), refused(EMAIL, IP));
  }

  @Test
  @DisplayName("A successful login clears the account's failures and doesn't count on the ip, the ip keeps the rest")
  void successClearsTheAccount() {
    // Arrange - 4 failures on this account and 15 on others (4 each, under their own limit), 19 from this ip
    fail(EMAIL, IP, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT - 1);
    for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES_PER_IP - LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT; i++) {
      limiter.admit("someone" + (i / 4) + "@studymatch.com", IP);
    }

    // Act - the 5th try on this account has the right password
    limiter.succeeded(limiter.admit(EMAIL, IP));

    // Assert - the account starts again, and the ip still has exactly one try left
    fail(EMAIL, OTHER_IP, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT - 1);
    assertDoesNotThrow(() -> limiter.admit(EMAIL, OTHER_IP));
    limiter.admit("other@studymatch.com", IP);
    refused("other@studymatch.com", IP);
  }

  @Test
  @DisplayName("A login still being checked when another one succeeds still counts if its password was wrong")
  void pendingSurvivesSuccess() {
    // Arrange - one login let in and still checking its password, then a right one on the same account
    LoginAttemptLimiter.Attempt slow = limiter.admit(EMAIL, IP);
    limiter.succeeded(limiter.admit(EMAIL, IP));

    // Act - the slow one turns out wrong
    limiter.failed(slow);

    // Assert - it counts, so 4 more failures reach the limit
    fail(EMAIL, IP, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT - 1);
    refused(EMAIL, IP);
  }

  @Test
  @DisplayName("A login that read the clock first is stored first, so it also leaves the window first")
  void attemptsStayInTimeOrder() throws Exception {
    // Arrange - the first login reads 10:00 and is held up there, the second one comes at 10:10
    CountDownLatch reading = new CountDownLatch(1);
    CountDownLatch go = new CountDownLatch(1);
    clock.holdNextRead(() -> {
      reading.countDown();
      try {
        go.await(500, TimeUnit.MILLISECONDS);
      } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
      }
    });
    Thread first = new Thread(() -> limiter.failed(limiter.admit(EMAIL, IP)));
    first.start();
    assertTrue(reading.await(5, TimeUnit.SECONDS));
    clock.advance(Duration.ofMinutes(10));
    Thread second = new Thread(() -> limiter.failed(limiter.admit(EMAIL, OTHER_IP)));
    second.start();

    // Act - if the clock were read outside the lock, the second would get in first and the 10:00 one after it
    second.join(2000);
    go.countDown();
    first.join(5000);
    second.join(5000);

    // Assert - at 10:16 the 10:00 one is gone and only the 10:10 one counts, so 4 more are let in
    clock.advance(Duration.ofMinutes(6));
    fail(EMAIL, IP, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT - 2);
    assertDoesNotThrow(() -> limiter.admit(EMAIL, IP));
  }

  @Test
  @DisplayName("A login that broke for another reason than the password doesn't count")
  void releaseDoesntCount() {
    // Arrange
    fail(EMAIL, IP, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT - 1);

    // Act
    limiter.release(limiter.admit(EMAIL, IP));

    // Assert - still one try left, so the 4 failures are all that count
    assertDoesNotThrow(() -> limiter.admit(EMAIL, IP));
    refused(EMAIL, IP);
  }

  @Test
  @DisplayName("The email counts the same with other capitals or spaces, and one nobody has counts like any other")
  void sameAccountKey() {
    // Arrange
    fail("Nobody@StudyMatch.com ", IP, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT);

    // Act + Assert
    refused("nobody@studymatch.com", OTHER_IP);
  }

  @Test
  @DisplayName("One ip trying many accounts is stopped after 20 failures, another ip isn't")
  void ipLimit() {
    // Arrange - a different account each time, so no account reaches its own limit
    for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES_PER_IP; i++) {
      limiter.admit("guess" + i + "@studymatch.com", IP);
    }

    // Act + Assert
    refused("new@studymatch.com", IP);
    assertDoesNotThrow(() -> limiter.admit("new@studymatch.com", OTHER_IP));
  }

  @Test
  @DisplayName("50 logins on one account at the same moment let exactly 5 in")
  void accountLimitUnderConcurrency() throws Exception {
    // Act
    int admitted = admittedAtOnce(50, i -> () -> limiter.admit(EMAIL, "192.0.2." + i));

    // Assert
    assertEquals(LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT, admitted);
  }

  @Test
  @DisplayName("50 logins from one ip on different accounts at the same moment let exactly 20 in")
  void ipLimitUnderConcurrency() throws Exception {
    // Act
    int admitted = admittedAtOnce(50, i -> () -> limiter.admit("guess" + i + "@studymatch.com", IP));

    // Assert
    assertEquals(LoginAttemptLimiter.MAX_FAILURES_PER_IP, admitted);
  }

  @Test
  @DisplayName("Forgetting the old failures while new ones come in never loses a new one")
  void forgetOldDuringAttempts() throws Exception {
    // Arrange - 4 old ones that are about to leave the window
    fail(EMAIL, IP, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT - 1);
    clock.advance(LoginAttemptLimiter.WINDOW);

    // Act - 5 new failures on another account while the cleanup runs over and over
    int admitted = admittedAtOnce(25, i -> i < LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT
        ? () -> limiter.admit("recent@studymatch.com", OTHER_IP)
        : () -> {
          limiter.forgetOld();
          return null;
        });

    // Assert - the old ones are gone and all 5 new ones still count
    assertEquals(25, admitted);
    fail(EMAIL, IP, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT);
    refused("recent@studymatch.com", OTHER_IP);
  }

}
