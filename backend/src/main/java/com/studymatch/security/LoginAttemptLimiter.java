package com.studymatch.security;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

// failed logins in the last 15 minutes, by email and by ip (#617). kept in memory: one server, and a restart
// forgetting them is fine. an email nobody has counts the same, so the answer never says whether it exists
@Component
public class LoginAttemptLimiter {

  public static final int MAX_FAILURES_PER_ACCOUNT = 5;
  public static final int MAX_FAILURES_PER_IP = 20;
  public static final Duration WINDOW = Duration.ofMinutes(15);

  private final Clock clock;
  private final Map<String, Deque<Instant>> byAccount = new ConcurrentHashMap<>();
  private final Map<String, Deque<Instant>> byIp = new ConcurrentHashMap<>();

  public LoginAttemptLimiter(Clock clock) {
    this.clock = clock;
  }

  // before the password is even checked, so the right one is refused too until the window passes
  public void check(String email, String ip) {
    Instant now = clock.instant();
    Duration wait = max(waitFor(byAccount, accountKey(email), MAX_FAILURES_PER_ACCOUNT, now),
        waitFor(byIp, ip, MAX_FAILURES_PER_IP, now));
    if (!wait.isZero()) {
      long seconds = Math.max(1, wait.toSeconds() + (wait.toNanosPart() > 0 ? 1 : 0));
      throw new StudyMatchException(ErrorCode.TOO_MANY_LOGIN_ATTEMPTS,
          Map.of("retryAfter", seconds, "minutes", (seconds + 59) / 60));
    }
  }

  public void failed(String email, String ip) {
    Instant now = clock.instant();
    add(byAccount, accountKey(email), now);
    add(byIp, ip, now);
  }

  // only the account's count, the ip keeps its own so one login can't clear the tries on other accounts
  public void succeeded(String email) {
    byAccount.remove(accountKey(email));
  }

  // emails and ips nobody tried again stay in the maps otherwise
  @Scheduled(fixedDelay = 15, timeUnit = TimeUnit.MINUTES)
  public void forgetOld() {
    Instant now = clock.instant();
    forgetOld(byAccount, now);
    forgetOld(byIp, now);
  }

  private static String accountKey(String email) {
    return email == null ? "" : email.strip().toLowerCase(Locale.ROOT);
  }

  // how long until enough failures leave the window to be under the limit again, zero if already under it.
  // two logins at once can both get past check, so there can be more than max
  private static Duration waitFor(Map<String, Deque<Instant>> failures, String key, int max, Instant now) {
    Deque<Instant> times = failures.get(key);
    if (times == null) {
      return Duration.ZERO;
    }
    synchronized (times) {
      dropExpired(times, now);
      if (times.size() < max) {
        return Duration.ZERO;
      }
      Instant last = times.stream().skip((long) times.size() - max).findFirst().orElseThrow();
      return Duration.between(now, last.plus(WINDOW));
    }
  }

  private static void add(Map<String, Deque<Instant>> failures, String key, Instant now) {
    Deque<Instant> times = failures.computeIfAbsent(key, ignored -> new ArrayDeque<>());
    synchronized (times) {
      dropExpired(times, now);
      times.addLast(now);
    }
  }

  private static void forgetOld(Map<String, Deque<Instant>> failures, Instant now) {
    failures.values().removeIf(times -> {
      synchronized (times) {
        dropExpired(times, now);
        return times.isEmpty();
      }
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
