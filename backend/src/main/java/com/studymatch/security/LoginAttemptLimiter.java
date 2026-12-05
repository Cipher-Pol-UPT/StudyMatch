package com.studymatch.security;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.TimeUnit;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

// login attempts in the last 15 minutes, by email and by ip (#617). kept in memory: one server, and a restart
// forgetting them is fine. an email nobody has counts the same, so the answer never says whether it exists.
// an attempt counts from the moment it's let in, before the password is checked, so logins sent at the same time
// can't all get past the limit. one lock covers both limits and the cleanup, logins are far too few for it to matter
@Component
public class LoginAttemptLimiter {

  public static final int MAX_FAILURES_PER_ACCOUNT = 5;
  public static final int MAX_FAILURES_PER_IP = 20;
  public static final Duration WINDOW = Duration.ofMinutes(15);

  // what admit gives back, so the attempt can be taken out again if the password was right
  public record Attempt(String account, String ip, Instant at) {
  }

  private final Clock clock;
  private final Object lock = new Object();
  private final Map<String, Deque<Instant>> byAccount = new HashMap<>();
  private final Map<String, Deque<Instant>> byIp = new HashMap<>();

  public LoginAttemptLimiter(Clock clock) {
    this.clock = clock;
  }

  // refuses with TOO_MANY_LOGIN_ATTEMPTS if either limit is reached, otherwise counts the attempt on both
  public Attempt admit(String email, String ip) {
    String account = accountKey(email);
    Instant now = clock.instant();
    synchronized (lock) {
      Duration wait = max(waitFor(byAccount, account, MAX_FAILURES_PER_ACCOUNT, now),
          waitFor(byIp, ip, MAX_FAILURES_PER_IP, now));
      if (!wait.isZero()) {
        long seconds = Math.max(1, wait.toSeconds() + (wait.toNanosPart() > 0 ? 1 : 0));
        throw new StudyMatchException(ErrorCode.TOO_MANY_LOGIN_ATTEMPTS,
            Map.of("retryAfter", seconds, "minutes", (seconds + 59) / 60));
      }
      byAccount.computeIfAbsent(account, ignored -> new ArrayDeque<>()).addLast(now);
      byIp.computeIfAbsent(ip, ignored -> new ArrayDeque<>()).addLast(now);
      return new Attempt(account, ip, now);
    }
  }

  // the password was right: the account starts again and this attempt leaves the ip's count. the ip's failures stay,
  // so one login can't clear the guesses on other accounts
  public void succeeded(Attempt attempt) {
    synchronized (lock) {
      byAccount.remove(attempt.account());
      undo(byIp, attempt.ip(), attempt.at());
    }
  }

  // the login broke for some other reason than the password, so the attempt doesn't count at all
  public void release(Attempt attempt) {
    synchronized (lock) {
      undo(byAccount, attempt.account(), attempt.at());
      undo(byIp, attempt.ip(), attempt.at());
    }
  }

  // emails and ips nobody tried again would stay in the maps otherwise
  @Scheduled(fixedDelay = 15, timeUnit = TimeUnit.MINUTES)
  public void forgetOld() {
    Instant now = clock.instant();
    synchronized (lock) {
      forgetOld(byAccount, now);
      forgetOld(byIp, now);
    }
  }

  private static String accountKey(String email) {
    return email == null ? "" : email.strip().toLowerCase(Locale.ROOT);
  }

  // how long until enough attempts leave the window to be under the limit again, zero if already under it
  private static Duration waitFor(Map<String, Deque<Instant>> attempts, String key, int max, Instant now) {
    Deque<Instant> times = attempts.get(key);
    if (times == null) {
      return Duration.ZERO;
    }
    dropExpired(times, now);
    if (times.size() < max) {
      return Duration.ZERO;
    }
    Instant last = times.stream().skip((long) times.size() - max).findFirst().orElseThrow();
    return Duration.between(now, last.plus(WINDOW));
  }

  private static void undo(Map<String, Deque<Instant>> attempts, String key, Instant at) {
    Deque<Instant> times = attempts.get(key);
    if (times != null) {
      times.removeLastOccurrence(at);
      if (times.isEmpty()) {
        attempts.remove(key);
      }
    }
  }

  private static void forgetOld(Map<String, Deque<Instant>> attempts, Instant now) {
    attempts.values().removeIf(times -> {
      dropExpired(times, now);
      return times.isEmpty();
    });
  }

  private static void dropExpired(Deque<Instant> times, Instant now) {
    while (!times.isEmpty() && !times.peekFirst().plus(WINDOW).isAfter(now)) {
      times.removeFirst();
    }
  }

  private static Duration max(Duration a, Duration b) {
    return a.compareTo(b) >= 0 ? a : b;
  }

}
