package com.studymatch.security;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

// login attempts in the last 15 minutes, by email and by ip (#617). kept in memory: one server, and a restart
// forgetting them is fine. an email nobody has counts the same, so the answer never says whether it exists.
// an attempt counts from the moment it's let in, before the password is checked, so logins sent at the same time
// can't all get past the limit. one lock covers both limits, the clock and the cleanup, logins are far too few for
// it to matter
@Component
public class LoginAttemptLimiter {

  public static final int MAX_FAILURES_PER_ACCOUNT = 5;
  public static final int MAX_FAILURES_PER_IP = 20;
  public static final Duration WINDOW = Duration.ofMinutes(15);

  // one login, from admit until its password was checked. the id keeps two at the same instant apart
  public record Attempt(long id, String account, String ip, Instant at) {
  }

  private final Clock clock;
  private final Object lock = new Object();
  private final Map<String, Deque<Attempt>> byAccount = new HashMap<>();
  private final Map<String, Deque<Attempt>> byIp = new HashMap<>();
  // let in, password not checked yet
  private final Set<Attempt> pending = new HashSet<>();
  private long nextId;

  public LoginAttemptLimiter(Clock clock) {
    this.clock = clock;
  }

  // refuses with TOO_MANY_LOGIN_ATTEMPTS if either limit is reached, otherwise counts the attempt on both. the clock
  // is read under the lock, so the attempts go in in time order, which the expiry relies on
  public Attempt admit(String email, String ip) {
    String account = accountKey(email);
    synchronized (lock) {
      Instant now = clock.instant();
      Duration wait = max(waitFor(byAccount, account, MAX_FAILURES_PER_ACCOUNT, now),
          waitFor(byIp, ip, MAX_FAILURES_PER_IP, now));
      if (!wait.isZero()) {
        long seconds = Math.max(1, wait.toSeconds() + (wait.toNanosPart() > 0 ? 1 : 0));
        throw new StudyMatchException(ErrorCode.TOO_MANY_LOGIN_ATTEMPTS,
            Map.of("retryAfter", seconds, "minutes", (seconds + 59) / 60));
      }
      Attempt attempt = new Attempt(nextId++, account, ip, now);
      byAccount.computeIfAbsent(account, ignored -> new ArrayDeque<>()).addLast(attempt);
      byIp.computeIfAbsent(ip, ignored -> new ArrayDeque<>()).addLast(attempt);
      pending.add(attempt);
      return attempt;
    }
  }

  // the password was wrong: the attempt stays counted
  public void failed(Attempt attempt) {
    synchronized (lock) {
      pending.remove(attempt);
    }
  }

  // the password was right: the account's finished failures go, and so does this attempt on the ip. logins on the
  // account still being checked stay, so one of them failing after this still counts. the ip keeps its failures,
  // so one login can't clear the guesses on other accounts
  public void succeeded(Attempt attempt) {
    synchronized (lock) {
      pending.remove(attempt);
      Deque<Attempt> account = byAccount.get(attempt.account());
      if (account != null) {
        account.removeIf(other -> !pending.contains(other));
        if (account.isEmpty()) {
          byAccount.remove(attempt.account());
        }
      }
      remove(byIp, attempt.ip(), attempt);
    }
  }

  // the login broke for some other reason than the password, so the attempt doesn't count at all
  public void release(Attempt attempt) {
    synchronized (lock) {
      pending.remove(attempt);
      remove(byAccount, attempt.account(), attempt);
      remove(byIp, attempt.ip(), attempt);
    }
  }

  // emails and ips nobody tried again would stay in the maps otherwise
  @Scheduled(fixedDelay = 15, timeUnit = TimeUnit.MINUTES)
  public void forgetOld() {
    synchronized (lock) {
      Instant now = clock.instant();
      forgetOld(byAccount, now);
      forgetOld(byIp, now);
      pending.removeIf(attempt -> expired(attempt, now));
    }
  }

  private static String accountKey(String email) {
    return email == null ? "" : email.strip().toLowerCase(Locale.ROOT);
  }

  // how long until enough attempts leave the window to be under the limit again, zero if already under it
  private static Duration waitFor(Map<String, Deque<Attempt>> attempts, String key, int max, Instant now) {
    Deque<Attempt> times = attempts.get(key);
    if (times == null) {
      return Duration.ZERO;
    }
    dropExpired(times, now);
    if (times.size() < max) {
      return Duration.ZERO;
    }
    Attempt last = times.stream().skip((long) times.size() - max).findFirst().orElseThrow();
    return Duration.between(now, last.at().plus(WINDOW));
  }

  private static void remove(Map<String, Deque<Attempt>> attempts, String key, Attempt attempt) {
    Deque<Attempt> times = attempts.get(key);
    if (times != null) {
      times.remove(attempt);
      if (times.isEmpty()) {
        attempts.remove(key);
      }
    }
  }

  private static void forgetOld(Map<String, Deque<Attempt>> attempts, Instant now) {
    attempts.values().removeIf(times -> {
      dropExpired(times, now);
      return times.isEmpty();
    });
  }

  private static void dropExpired(Deque<Attempt> times, Instant now) {
    while (!times.isEmpty() && expired(times.peekFirst(), now)) {
      times.removeFirst();
    }
  }

  private static boolean expired(Attempt attempt, Instant now) {
    return !attempt.at().plus(WINDOW).isAfter(now);
  }

  private static Duration max(Duration a, Duration b) {
    return a.compareTo(b) >= 0 ? a : b;
  }

}
