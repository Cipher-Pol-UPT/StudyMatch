package com.studymatch.models;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Collections;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

import org.hibernate.annotations.ColumnDefault;

import com.studymatch.enums.StudyRoomStatus;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Entity
public class StudyRoom {

  public static final int CONFIRMATION_WINDOW_HOURS = 48;
  // when a StudyRoom can be and how long it lasts (#658)
  public static final LocalTime OPENS = LocalTime.of(8, 0);
  public static final LocalTime CLOSES = LocalTime.of(23, 0);
  public static final Duration LONGEST = Duration.ofHours(4);

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne
  @NotNull
  private TutorRole tutorRole;

  @NotNull
  private LocalDateTime startsAt;

  @NotNull
  private LocalDateTime endsAt;

  @NotBlank
  private String link;

  @Size(max = 500)
  private String description;

  @Min(2)
  @Max(20)
  private int capacity;

  @Column(nullable = false)
  @ColumnDefault("false")
  private boolean open;

  @Enumerated(EnumType.STRING)
  @NotNull
  private StudyRoomStatus status = StudyRoomStatus.SCHEDULED;

  @Size(max = 500)
  private String cancellationReason;

  @OneToMany(mappedBy = "studyRoom", cascade = CascadeType.ALL, orphanRemoval = true)
  private Set<Participation> participations = new HashSet<>();

  protected StudyRoom() {
  }

  public StudyRoom(TutorRole tutorRole, LocalDateTime startsAt, LocalDateTime endsAt, int capacity,
      String description, String link) {
    this(tutorRole, startsAt, endsAt, capacity, description, link, false);
  }

  public StudyRoom(TutorRole tutorRole, LocalDateTime startsAt, LocalDateTime endsAt, int capacity,
      String description, String link, boolean open) {
    validateTimes(startsAt, endsAt);
    this.tutorRole = tutorRole;
    this.startsAt = startsAt;
    this.endsAt = endsAt;
    this.capacity = capacity;
    this.description = description;
    this.link = link;
    this.open = open;
  }

  public Long getId() {
    return id;
  }

  public TutorRole getTutorRole() {
    return tutorRole;
  }

  public LocalDateTime getStartsAt() {
    return startsAt;
  }

  public LocalDateTime getEndsAt() {
    return endsAt;
  }

  public String getLink() {
    return link;
  }

  public String getDescription() {
    return description;
  }

  public int getCapacity() {
    return capacity;
  }

  public boolean isOpen() {
    return open;
  }

  public StudyRoomStatus getStatus() {
    // the tutor didn't confirm in time, so it's completed with nobody attended
    if (status == StudyRoomStatus.SCHEDULED
        && LocalDateTime.now().isAfter(endsAt.plusHours(CONFIRMATION_WINDOW_HOURS))) {
      return StudyRoomStatus.COMPLETED;
    }
    if (status == StudyRoomStatus.SCHEDULED && participations.size() >= capacity) {
      return StudyRoomStatus.FULL;
    }
    return status;
  }

  // StudyRoom suggestions (#449): scheduled, with places left and not started yet
  public boolean isOpenToJoin() {
    return getStatus() == StudyRoomStatus.SCHEDULED && LocalDateTime.now().isBefore(startsAt);
  }

  // StudyRoom suggestions (#449): whether the room shares time with a busy period. A lesson Staff added by hand has
  // no end, so it only takes its start
  public boolean clashesWith(LocalDateTime start, LocalDateTime end) {
    if (end == null) {
      return !start.isBefore(startsAt) && start.isBefore(endsAt);
    }
    return start.isBefore(endsAt) && end.isAfter(startsAt);
  }

  public String getCancellationReason() {
    return cancellationReason;
  }

  public Set<Participation> getParticipations() {
    return Collections.unmodifiableSet(participations);
  }

  // create StudyRoom: the generated Meet link, only asked for once the room passed its checks
  public void useGeneratedLink(String link) {
    this.link = link;
  }

  public void update(LocalDateTime startsAt, LocalDateTime endsAt, int capacity, String description, String link) {
    update(startsAt, endsAt, capacity, description, link, open);
  }

  public void update(LocalDateTime startsAt, LocalDateTime endsAt, int capacity, String description, String link,
      boolean open) {
    requireOpenAndNotStarted();
    validateTimes(startsAt, endsAt);
    if (capacity < participations.size()) {
      throw new StudyMatchException(ErrorCode.CAPACITY_BELOW_PARTICIPANTS,
          Map.of("participants", participations.size()));
    }
    this.startsAt = startsAt;
    this.endsAt = endsAt;
    this.capacity = capacity;
    this.description = description;
    this.link = link;
    this.open = open;
  }

  public void cancel(String cancellationReason) {
    requireOpenAndNotStarted();
    this.status = StudyRoomStatus.CANCELLED;
    this.cancellationReason = cancellationReason;
  }

  public void join(Student student) {
    requireOpenAndNotStarted();
    if (sameStudent(student, tutorRole.getStudent())) {
      throw new StudyMatchException(ErrorCode.TUTOR_CANNOT_JOIN_OWN_STUDYROOM);
    }
    if (findParticipation(student) != null) {
      throw new StudyMatchException(ErrorCode.ALREADY_JOINED_STUDYROOM);
    }
    if (getStatus() == StudyRoomStatus.FULL) {
      throw new StudyMatchException(ErrorCode.STUDYROOM_FULL);
    }
    participations.add(new Participation(this, student));
  }

  public void leave(Student student) {
    requireOpenAndNotStarted();
    Participation participation = findParticipation(student);
    if (participation == null) {
      throw new StudyMatchException(ErrorCode.NOT_A_PARTICIPANT);
    }
    participations.remove(participation);
  }

  // participants missing from the set count as not attended, and the room is completed
  public void confirmAttendance(Set<Long> attendeeNumbers) {
    requireOpen();
    if (LocalDateTime.now().isBefore(endsAt)) {
      throw new StudyMatchException(ErrorCode.STUDYROOM_NOT_ENDED);
    }
    Set<Long> participantNumbers = new HashSet<>();
    participations.forEach(p -> participantNumbers.add(p.getStudent().getNumber()));
    for (Long number : attendeeNumbers) {
      if (!participantNumbers.contains(number)) {
        throw new StudyMatchException(ErrorCode.ATTENDEE_NOT_A_PARTICIPANT, Map.of("number", number));
      }
    }
    participations.forEach(p -> p.setAttended(attendeeNumbers.contains(p.getStudent().getNumber())));
    this.status = StudyRoomStatus.COMPLETED;
  }

  private Participation findParticipation(Student student) {
    return participations.stream()
        .filter(p -> sameStudent(p.getStudent(), student))
        .findFirst()
        .orElse(null);
  }

  // by number, since the student and the room's participants are loaded in different transactions and aren't the same
  // instance (#682). One not saved yet has no number and is only itself
  private static boolean sameStudent(Student a, Student b) {
    return a == b || (a.getNumber() != null && a.getNumber().equals(b.getNumber()));
  }

  private void requireOpen() {
    StudyRoomStatus current = getStatus();
    if (current == StudyRoomStatus.CANCELLED || current == StudyRoomStatus.COMPLETED) {
      throw new StudyMatchException(ErrorCode.STUDYROOM_CLOSED);
    }
  }

  private void requireOpenAndNotStarted() {
    requireOpen();
    if (!LocalDateTime.now().isBefore(startsAt)) {
      throw new StudyMatchException(ErrorCode.STUDYROOM_ALREADY_STARTED);
    }
  }

  private static void validateTimes(LocalDateTime startsAt, LocalDateTime endsAt) {
    if (startsAt.isBefore(LocalDateTime.now())) {
      throw new StudyMatchException(ErrorCode.STUDYROOM_IN_PAST);
    }
    if (!endsAt.isAfter(startsAt)) {
      throw new StudyMatchException(ErrorCode.STUDYROOM_ENDS_BEFORE_START);
    }
  }

  // create and edit StudyRoom (#658): on one day between 8:00 and 23:00, at most 4 hours. only the tutor's
  // requests go through it, so rooms made in tests at any hour still work
  public static void checkLimits(LocalDateTime startsAt, LocalDateTime endsAt) {
    if (!startsAt.toLocalDate().equals(endsAt.toLocalDate()) || startsAt.toLocalTime().isBefore(OPENS)
        || endsAt.toLocalTime().isAfter(CLOSES)) {
      throw new StudyMatchException(ErrorCode.STUDYROOM_OUTSIDE_HOURS);
    }
    if (endsAt.isAfter(startsAt.plus(LONGEST))) {
      throw new StudyMatchException(ErrorCode.STUDYROOM_TOO_LONG);
    }
  }

}
