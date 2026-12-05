package com.studymatch.security;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

class LoginAttemptLimiterTest {

  private static final String EMAIL = "50003@students.studymatch.com";
  private static final String IP = "203.0.113.7";

  private MovingClock clock;
  private LoginAttemptLimiter limiter;

  // a clock the test moves by hand
  private static final class MovingClock extends Clock {
    private Instant now = Instant.parse("2026-12-05T10:00:00Z");

    void advance(Duration duration) {
      now = now.plus(duration);
    }

    @Override
    public Instant instant() {
      return now;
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

  private void fail(String email, String ip, int times) {
    for (int i = 0; i < times; i++) {
      limiter.failed(email, ip);
    }
  }

  private Map<String, Object> refused(String email, String ip) {
    StudyMatchException e = assertThrows(StudyMatchException.class, () -> limiter.check(email, ip));
    assertEquals(ErrorCode.TOO_MANY_LOGIN_ATTEMPTS, e.getCode());
    return e.getParams();
  }

  @Test
  @DisplayName("4 failed logins still let the 5th try in, after 5 the next one waits the whole 15 minutes")
  void accountLimit() {
    // Arrange
    fail(EMAIL, IP, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT - 1);

    // Act + Assert
    assertDoesNotThrow(() -> limiter.check(EMAIL, IP));
    limiter.failed(EMAIL, IP);
    assertEquals(Map.of("retryAfter", 900L, "minutes", 15L), refused(EMAIL, IP));
  }

  @Test
  @DisplayName("The wait is until the oldest failure is 15 minutes old, then logging in works again")
  void waitsForTheOldestFailure() {
    // Arrange - one failure a minute, the oldest is 4 minutes old when the 5th comes in
    for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT; i++) {
      limiter.failed(EMAIL, IP);
      clock.advance(Duration.ofMinutes(1));
    }

    // Act
    Map<String, Object> params = refused(EMAIL, IP);
    clock.advance(Duration.ofMinutes(10));

    // Assert - 15 - 5 minutes = 600 s, and 10 minutes later the oldest has left the window
    assertEquals(Map.of("retryAfter", 600L, "minutes", 10L), params);
    assertDoesNotThrow(() -> limiter.check(EMAIL, IP));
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
  @DisplayName("A successful login clears the account's failures, not the ip's")
  void successClearsTheAccount() {
    // Arrange - 19 from this ip, 4 of them on this account
    fail(EMAIL, IP, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT - 1);
    fail("someone@studymatch.com", IP, LoginAttemptLimiter.MAX_FAILURES_PER_IP - LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT);

    // Act
    limiter.succeeded(EMAIL);

    // Assert - the account starts again, the ip still has one try left
    fail(EMAIL, "198.51.100.1", LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT - 1);
    assertDoesNotThrow(() -> limiter.check(EMAIL, "198.51.100.1"));
    limiter.failed("other@studymatch.com", IP);
    refused("other@studymatch.com", IP);
  }

  @Test
  @DisplayName("The email counts the same with other capitals or spaces, and one nobody has counts like any other")
  void sameAccountKey() {
    // Arrange
    fail("Nobody@StudyMatch.com ", IP, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT);

    // Act + Assert
    refused("nobody@studymatch.com", "198.51.100.1");
  }

  @Test
  @DisplayName("One ip trying many accounts is stopped after 20 failures, another ip isn't")
  void ipLimit() {
    // Arrange - a different account each time, so no account reaches its own limit
    for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES_PER_IP; i++) {
      limiter.failed("guess" + i + "@studymatch.com", IP);
    }

    // Act + Assert
    refused("new@studymatch.com", IP);
    assertDoesNotThrow(() -> limiter.check("new@studymatch.com", "198.51.100.1"));
  }

  @Test
  @DisplayName("More failures than the limit, from logins at the same time, wait until enough have left the window")
  void overTheLimit() {
    // Arrange - 6 failures a minute apart, 2 have to leave the window to be under 5 again
    for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT + 1; i++) {
      limiter.failed(EMAIL, IP);
      clock.advance(Duration.ofMinutes(1));
    }

    // Act + Assert - the second one is 5 minutes old, so 10 minutes left
    assertEquals(Map.of("retryAfter", 600L, "minutes", 10L), refused(EMAIL, IP));
  }

  @Test
  @DisplayName("Forgetting the old failures keeps the recent ones")
  void forgetOld() {
    // Arrange - 4 old ones and 5 recent ones on another account
    fail(EMAIL, IP, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT - 1);
    clock.advance(LoginAttemptLimiter.WINDOW);
    fail("recent@studymatch.com", "198.51.100.1", LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT);

    // Act
    limiter.forgetOld();

    // Assert
    fail(EMAIL, IP, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT - 1);
    assertDoesNotThrow(() -> limiter.check(EMAIL, IP));
    refused("recent@studymatch.com", "198.51.100.1");
  }

}
