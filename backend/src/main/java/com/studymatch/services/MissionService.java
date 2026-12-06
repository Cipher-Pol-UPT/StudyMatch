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
import com.studymatch.enums.NotificationTarget;
import com.studymatch.enums.NotificationType;
import com.studymatch.enums.StudyRoomStatus;
import com.studymatch.events.MissionActivityEvent;
import com.studymatch.models.MissionProgress;
import com.studymatch.models.Participation;
import com.studymatch.models.Student;
import com.studymatch.repositories.MissionProgressRepository;

@Service
public class MissionService {

  private static final List<Mission> DAILIES = Arrays.stream(Mission.values())
      .filter(mission -> mission.cadence() == MissionCadence.DAILY).toList();

  private final MissionProgressRepository progress;
  private final CoinTransactionService ledger;
  private final StudentService students;
  private final ParticipationService participations;
  private final NotificationService notifications;
  private final Clock clock;

  public MissionService(MissionProgressRepository progress, CoinTransactionService ledger, StudentService students,
      ParticipationService participations, NotificationService notifications, Clock missionClock) {
    this.progress = progress;
    this.ledger = ledger;
    this.students = students;
    this.participations = participations;
    this.notifications = notifications;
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

  @EventListener
  @Transactional(propagation = Propagation.MANDATORY)
  public void record(MissionActivityEvent event) {
    Instant at = clock.instant();
    LocalDate day = LocalDate.ofInstant(at, clock.getZone());
    // Attendance can update several wallets in one transaction. Take their locks in student number order.
    event.activities().entrySet().stream().sorted(Map.Entry.comparingByKey()).forEach(entry ->
        advance(students.lockForCoinUpdate(entry.getKey()), entry.getValue(), day, at));
  }

  @Transactional
  public void creditStartedBookings() {
    Instant at = clock.instant();
    // StudyRoom startsAt is the local time used by the room service.
    List<Participation> due = participations.findDueMissionBookings(LocalDateTime.ofInstant(at, ZoneId.systemDefault()));
    for (Participation booking : due) {
      if (booking.getStudyRoom().getStatus() != StudyRoomStatus.CANCELLED) {
        Student student = students.lockForCoinUpdate(booking.getStudent().getNumber());
        advance(student, Action.BOOKING_STARTED, booking.getStudyRoom().getStartsAt().toLocalDate(), at);
      }
      participations.finishMissionBooking(booking.getId());
    }
  }

  private void advance(Student student, Action action, LocalDate day, Instant at) {
    boolean dailyCompleted = false;
    for (Mission mission : Mission.values()) {
      if (matches(mission, action)) {
        if (advance(student, mission, day, day, at) && mission.cadence() == MissionCadence.DAILY) {
          dailyCompleted = true;
        }
      }
    }
    if (dailyCompleted && progress.countByStudentNumberAndPeriodStartAndMissionInAndCompletedAtIsNotNull(
        student.getNumber(), day, DAILIES) >= 2) {
      advance(student, Mission.BUILD_A_ROUTINE, day, day, at);
    }
  }

  private static boolean matches(Mission mission, Action action) {
    return mission.action() == action || (action == Action.NOTE_CREATED && mission.action() == Action.NOTE_CHANGED);
  }

  private boolean advance(Student student, Mission mission, LocalDate day, LocalDate contributionDay, Instant at) {
    Long studentNumber = student.getNumber();
    LocalDate period = mission.cadence().startOf(day);
    MissionProgress row = progress.findByStudentNumberAndMissionAndPeriodStart(studentNumber, mission, period)
        .orElseGet(() -> progress.save(new MissionProgress(studentNumber, mission, period)));
    if (!row.advance(contributionDay, at)) {
      return false;
    }
    ledger.awardMission(studentNumber, mission, period, at);
    // only the moment it's completed, so once per mission and period (#680)
    notifications.notify(student, NotificationType.MISSION_COMPLETED, NotificationTarget.MISSION, null,
        Map.of("mission", mission.name(), "coins", mission.coins()));
    return true;
  }
}
