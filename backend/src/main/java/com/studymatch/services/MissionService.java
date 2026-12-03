package com.studymatch.services;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.MissionProgressDTO;
import com.studymatch.enums.Mission;
import com.studymatch.enums.Mission.Action;
import com.studymatch.enums.MissionCadence;
import com.studymatch.enums.StudyRoomStatus;
import com.studymatch.events.MissionActivityEvent;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.CoinTransaction;
import com.studymatch.models.MissionProgress;
import com.studymatch.models.Participation;
import com.studymatch.repositories.CoinTransactionRepository;
import com.studymatch.repositories.MissionProgressRepository;
import com.studymatch.repositories.ParticipationRepository;
import com.studymatch.repositories.StudentRepository;

@Service
public class MissionService {

  private static final List<Mission> DAILIES = Arrays.stream(Mission.values())
      .filter(mission -> mission.cadence() == MissionCadence.DAILY).toList();

  private final MissionProgressRepository progress;
  private final CoinTransactionRepository ledger;
  private final StudentRepository students;
  private final ParticipationRepository participations;
  private final Clock clock;

  public MissionService(MissionProgressRepository progress, CoinTransactionRepository ledger, StudentRepository students,
      ParticipationRepository participations, Clock missionClock) {
    this.progress = progress;
    this.ledger = ledger;
    this.students = students;
    this.participations = participations;
    this.clock = missionClock;
  }

  @Transactional(readOnly = true)
  public List<MissionProgressDTO> list(Long studentNumber) {
    LocalDate today = LocalDate.now(clock);
    List<LocalDate> periods = Arrays.stream(MissionCadence.values()).map(cadence -> cadence.startOf(today))
        .distinct().toList();
    Map<Mission, MissionProgress> current = new EnumMap<>(Mission.class);
    for (MissionProgress row : progress.findByStudentNumberAndPeriodStartIn(studentNumber, periods)) {
      if (row.getPeriodStart().equals(row.getMission().cadence().startOf(today))) {
        current.put(row.getMission(), row);
      }
    }
    return Arrays.stream(Mission.values()).map(mission -> {
      MissionProgress row = current.get(mission);
      LocalDate reset = mission.cadence().nextStart(today);
      Instant resetsAt = reset == null ? null : reset.atStartOfDay(clock.getZone()).toInstant();
      return new MissionProgressDTO(mission, mission.cadence(), mission.goal(), row == null ? 0 : row.progress(),
          mission.coins(), row == null ? null : row.getCompletedAt(), resetsAt);
    }).toList();
  }

  @Transactional(readOnly = true)
  public long balance(Long studentNumber) {
    return ledger.balance(studentNumber);
  }

  // The store calls this with its persisted purchase ID in the purchase transaction. No public credit or transfer API.
  @Transactional(propagation = Propagation.MANDATORY)
  public boolean spendForPurchase(Long studentNumber, Long purchaseId, int coins) {
    if (coins <= 0 || purchaseId == null || purchaseId <= 0) {
      throw new IllegalArgumentException("Expected a positive coin amount and a persisted purchase ID");
    }
    lockWallet(studentNumber);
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

  @EventListener
  @Transactional(propagation = Propagation.MANDATORY)
  public void record(MissionActivityEvent event) {
    Instant at = clock.instant();
    LocalDate day = LocalDate.ofInstant(at, clock.getZone());
    // Attendance can update several wallets in one transaction. Take their locks in student number order.
    event.activities().entrySet().stream().sorted(Map.Entry.comparingByKey()).forEach(entry -> {
      lockWallet(entry.getKey());
      advance(entry.getKey(), entry.getValue(), day, event.plannedFor(), at);
    });
  }

  @Transactional
  public void creditStartedBookings() {
    Instant at = clock.instant();
    // StudyRoom startsAt is the local time used by the room service.
    List<Participation> due = participations.findDueMissionBookings(LocalDateTime.ofInstant(at, ZoneId.systemDefault()));
    for (Participation booking : due) {
      if (booking.getStudyRoom().getStatus() != StudyRoomStatus.CANCELLED) {
        Long studentNumber = booking.getStudent().getNumber();
        lockWallet(studentNumber);
        advance(studentNumber, Action.BOOKING_STARTED, booking.getStudyRoom().getStartsAt().toLocalDate(), null, at);
      }
      participations.finishMissionBooking(booking.getId());
    }
  }

  private void advance(Long studentNumber, Action action, LocalDate day, LocalDate plannedFor, Instant at) {
    boolean dailyCompleted = false;
    for (Mission mission : Mission.values()) {
      if (matches(mission, action, day, plannedFor)) {
        LocalDate contributionDay = mission == Mission.MAKE_A_WEEKLY_PLAN ? plannedFor : day;
        if (advance(studentNumber, mission, day, contributionDay, at) && mission.cadence() == MissionCadence.DAILY) {
          dailyCompleted = true;
        }
      }
    }
    if (dailyCompleted
        && progress.countByStudentNumberAndPeriodStartAndMissionInAndCompletedAtIsNotNull(studentNumber, day, DAILIES) >= 2) {
      advance(studentNumber, Mission.BUILD_A_ROUTINE, day, day, at);
    }
  }

  private static boolean matches(Mission mission, Action action, LocalDate day, LocalDate plannedFor) {
    if (action == Action.TASK_PLANNED && (plannedFor == null
        || mission == Mission.PLAN_YOUR_STUDY && plannedFor.isAfter(day.plusDays(1)))) {
      return false;
    }
    return mission.action() == action || (action == Action.NOTE_CREATED && mission.action() == Action.NOTE_CHANGED);
  }

  private boolean advance(Long studentNumber, Mission mission, LocalDate day, LocalDate contributionDay, Instant at) {
    LocalDate period = mission.cadence().startOf(day);
    MissionProgress row = progress.findByStudentNumberAndMissionAndPeriodStart(studentNumber, mission, period)
        .orElseGet(() -> progress.save(new MissionProgress(studentNumber, mission, period)));
    if (!row.advance(contributionDay, at)) {
      return false;
    }
    String reference = "mission:" + mission.name() + ":" + period;
    ledger.save(new CoinTransaction(studentNumber, mission.coins(), reference, at));
    return true;
  }

  private void lockWallet(Long studentNumber) {
    students.findLockedByNumber(studentNumber).orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
  }
}
