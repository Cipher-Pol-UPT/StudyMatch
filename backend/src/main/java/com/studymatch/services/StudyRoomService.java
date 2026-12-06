package com.studymatch.services;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.CalendarEventDTO;
import com.studymatch.dtos.CalendarQueryDTO;
import com.studymatch.dtos.CreateStudyRoomRequestDTO;
import com.studymatch.dtos.MeetLinksDTO;
import com.studymatch.dtos.ParticipantDTO;
import com.studymatch.dtos.StudyRoomDTO;
import com.studymatch.dtos.StudyRoomDetailDTO;
import com.studymatch.dtos.UpdateStudyRoomRequestDTO;
import com.studymatch.enums.Achievement;
import com.studymatch.enums.Mission.Action;
import com.studymatch.enums.NotificationTarget;
import com.studymatch.enums.NotificationType;
import com.studymatch.enums.StudyRoomStatus;
import com.studymatch.events.MissionActivityEvent;
import com.studymatch.events.TutorActivityEvent;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.DegreeSubject;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Participation;
import com.studymatch.models.Student;
import com.studymatch.models.StudyRoom;
import com.studymatch.models.Subject;
import com.studymatch.models.TutorRole;
import com.studymatch.repositories.StudyRoomRepository;
import com.studymatch.utils.MeetLinkGenerator;
import com.studymatch.utils.SearchPatterns;

import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;

@Service
public class StudyRoomService {

  // StudyRoom suggestions (#449): how many the StudyRooms page shows
  public static final int SUGGESTIONS = 3;

  private final StudyRoomRepository studyRoomRepository;
  private final TutorRoleService tutorRoleService;
  private final RatingService ratingService;
  private final EnrolmentService enrolmentService;
  private final ApplicationEventPublisher eventPublisher;
  private final MeetLinkGenerator meetLinkGenerator;
  private final NotificationService notificationService;

  public StudyRoomService(StudyRoomRepository studyRoomRepository, TutorRoleService tutorRoleService,
      RatingService ratingService, EnrolmentService enrolmentService, ApplicationEventPublisher eventPublisher,
      MeetLinkGenerator meetLinkGenerator, NotificationService notificationService) {
    this.studyRoomRepository = studyRoomRepository;
    this.tutorRoleService = tutorRoleService;
    this.ratingService = ratingService;
    this.enrolmentService = enrolmentService;
    this.eventPublisher = eventPublisher;
    this.meetLinkGenerator = meetLinkGenerator;
    this.notificationService = notificationService;
  }

  // only whether it's set up, never a call to Google: the form asks once when it opens (#681)
  public MeetLinksDTO meetLinks() {
    return new MeetLinksDTO(meetLinkGenerator.isSetUp());
  }

  @Transactional
  public StudyRoomDTO create(Long tutorNumber, CreateStudyRoomRequestDTO request) {
    TutorRole tutorRole = tutorRoleService.getByStudentAndSubject(tutorNumber, request.subjectId());

    // the constructor checks the times first, so a past or backwards room is reported before any overlap
    StudyRoom room = new StudyRoom(tutorRole, request.startsAt(), request.endsAt(), request.capacity(),
        request.description(), request.link(), Boolean.TRUE.equals(request.open()));
    StudyRoom.checkLimits(request.startsAt(), request.endsAt());

    List<StudyRoom> overlapping = studyRoomRepository.findOverlapping(tutorNumber, request.startsAt(),
        request.endsAt());
    if (!overlapping.isEmpty()) {
      StudyRoom conflict = overlapping.get(0);
      throw new StudyMatchException(ErrorCode.STUDYROOM_OVERLAP, Map.of(
          "id", conflict.getId(),
          "subject", conflict.getTutorRole().getSubject().getName(),
          "startsAt", conflict.getStartsAt().toString(),
          "endsAt", conflict.getEndsAt().toString()));
    }

    // last, so Google is only asked for a room that will be saved
    if (request.link() == null) {
      room.useGeneratedLink(meetLinkGenerator.createLink());
    }

    return StudyRoomDTO.from(studyRoomRepository.save(room));
  }

  // edit StudyRoom (#51): a tutor changes their room's details, the subject can't change
  @Transactional
  public StudyRoomDTO update(Long tutorNumber, Long roomId, UpdateStudyRoomRequestDTO request) {
    StudyRoom room = getHostedRoom(tutorNumber, roomId);
    // before the model changes anything (#658)
    StudyRoom.checkLimits(request.startsAt(), request.endsAt());

    // the model checks it's still open and not started, the times and the capacity first,
    // so a past or backwards room is reported before any overlap (the same as create).
    // a null link keeps the current one for now, so the entity never holds a null before the checks pass
    room.update(request.startsAt(), request.endsAt(), request.capacity(), request.description(),
        request.link() != null ? request.link() : room.getLink(),
        request.open() != null ? request.open() : room.isOpen());

    // the room's own old slot must not count as an overlap, so drop it from the tutor's overlapping rooms
    List<StudyRoom> overlapping = studyRoomRepository.findOverlapping(tutorNumber, request.startsAt(),
        request.endsAt()).stream()
        .filter(other -> !other.getId().equals(roomId))
        .toList();
    if (!overlapping.isEmpty()) {
      StudyRoom conflict = overlapping.get(0);
      throw new StudyMatchException(ErrorCode.STUDYROOM_OVERLAP, Map.of(
          "id", conflict.getId(),
          "subject", conflict.getTutorRole().getSubject().getName(),
          "startsAt", conflict.getStartsAt().toString(),
          "endsAt", conflict.getEndsAt().toString()));
    }

    // last, so Google is only asked for a room that will be saved
    if (request.link() == null) {
      room.useGeneratedLink(meetLinkGenerator.createLink());
    }
    StudyRoom saved = studyRoomRepository.save(room);
    Map<String, Object> params = roomParams(saved);
    params.put("endsAt", saved.getEndsAt().toString());
    notificationService.notifyAll(participantsOf(saved), NotificationType.STUDYROOM_UPDATED,
        NotificationTarget.STUDYROOM, saved.getId(), params);
    return StudyRoomDTO.from(saved);
  }

  // The calendar shows active rooms the student hosts, joined or can see by subject (#634).
  @Transactional(readOnly = true)
  public List<StudyRoomDTO> listRooms(Long viewerNumber, Long subjectId, String tutor, String topic, LocalDate date) {
    List<Specification<StudyRoom>> filters = new ArrayList<>();
    filters.add(activeRooms().and(personalTo(viewerNumber).or(subjectVisibleTo(viewerNumber))));
    if (subjectId != null) {
      filters.add((room, query, where) -> where.equal(room.get("tutorRole").get("subject").get("id"), subjectId));
    }
    if (tutor != null && !tutor.isBlank()) {
      String search = tutor.trim();
      filters.add((room, query, where) -> where.like(
          where.lower(room.get("tutorRole").get("student").get("name")), SearchPatterns.containing(search),
          SearchPatterns.ESCAPE));
    }
    if (topic != null && !topic.isBlank()) {
      String search = topic.trim();
      filters.add((room, query, where) -> where.like(where.lower(room.get("description")),
          SearchPatterns.containing(search), SearchPatterns.ESCAPE));
    }
    if (date != null) {
      LocalDateTime start = date.atStartOfDay();
      filters.add((room, query, where) -> where.and(
          where.greaterThanOrEqualTo(room.get("startsAt"), start),
          where.lessThan(room.get("startsAt"), start.plusDays(1))));
    }
    return studyRoomRepository.findAll(Specification.allOf(filters), Sort.by("startsAt")).stream()
        .map(room -> StudyRoomDTO.from(room, canSeeLink(room, viewerNumber)))
        .toList();
  }

  // StudyRoom suggestions (#449): the rooms of the student's subjects they could join that end by `until`, as far as
  // the busy times go, and clash with none of them, the soonest first. Only subjects they are taking this year.
  @Transactional(readOnly = true)
  public List<StudyRoomDTO> suggest(Long studentNumber, List<CalendarEventDTO> busy, LocalDateTime until) {
    List<Long> subjectIds = enrolmentService.listStudyRoomSubjects(studentNumber).stream().map(Subject::getId).toList();
    if (subjectIds.isEmpty()) {
      return List.of();
    }
    LocalDateTime now = LocalDateTime.now();
    Specification<StudyRoom> upcoming = (room, query, where) -> where.and(
        where.equal(room.get("status"), StudyRoomStatus.SCHEDULED),
        where.greaterThan(room.get("startsAt"), now),
        where.lessThanOrEqualTo(room.get("endsAt"), until),
        room.get("tutorRole").get("subject").get("id").in(subjectIds));
    return studyRoomRepository.findAll(upcoming, Sort.by("startsAt")).stream()
        .filter(StudyRoom::isOpenToJoin)
        // neither hosted nor already joined
        .filter(room -> !canSeeLink(room, studentNumber))
        .filter(room -> busy.stream().noneMatch(event -> room.clashesWith(event.startsAt(), event.endsAt())))
        .limit(SUGGESTIONS)
        .map(room -> StudyRoomDTO.from(room, false))
        .toList();
  }

  @Transactional(readOnly = true)
  public StudyRoomDetailDTO getRoom(Long roomId, Long viewerNumber) {
    StudyRoom room = studyRoomRepository.findById(roomId)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
    TutorRole tutorRole = room.getTutorRole();
    boolean hosted = tutorRole.getStudent().getNumber().equals(viewerNumber);
    boolean joined = room.getParticipations().stream()
        .anyMatch(participation -> participation.getStudent().getNumber().equals(viewerNumber));
    // the same checks the Join use case (#45) enforces, so the option is only shown when it can work
    boolean canJoin = !hosted && !joined && room.isOpenToJoin() && isEligible(viewerNumber, room);
    return StudyRoomDetailDTO.from(room, ratingService.getAverageStars(tutorRole),
        ratingService.countRatings(tutorRole), hosted, joined, canJoin);
  }

  // Students still taking the subject can join closed rooms. Other students need an open room in a visible subject.
  private boolean isEligible(Long studentNumber, StudyRoom room) {
    Subject subject = room.getTutorRole().getSubject();
    return (enrolmentService.isEnrolledInCurrentEdition(studentNumber, subject)
        && !enrolmentService.hasPassed(studentNumber, subject))
        || (room.isOpen() && studyRoomRepository.exists(subjectVisibleTo(studentNumber)
            .and((candidate, query, where) -> where.equal(candidate.get("id"), room.getId()))));
  }

  private static Specification<StudyRoom> subjectVisibleTo(Long studentNumber) {
    return (room, query, where) -> {
      Path<Subject> subject = room.get("tutorRole").get("subject");
      Subquery<Integer> degreeMembership = query.subquery(Integer.class);
      Root<DegreeSubject> degreeSubject = degreeMembership.from(DegreeSubject.class);
      Root<Student> student = degreeMembership.from(Student.class);
      degreeMembership.select(where.literal(1)).where(where.equal(student.get("number"), studentNumber),
          where.equal(degreeSubject.get("degree"), student.get("degree")),
          where.equal(degreeSubject.get("subject"), subject));

      Subquery<Integer> pastEnrolment = query.subquery(Integer.class);
      Root<Enrolment> enrolment = pastEnrolment.from(Enrolment.class);
      pastEnrolment.select(where.literal(1)).where(where.equal(enrolment.get("student").get("number"), studentNumber),
          where.equal(enrolment.get("subjectEdition").get("subject"), subject));
      return where.or(where.exists(degreeMembership), where.exists(pastEnrolment));
    };
  }

  private static Specification<StudyRoom> personalTo(Long studentNumber) {
    return (room, query, where) -> {
      Subquery<Integer> joined = query.subquery(Integer.class);
      Root<Participation> participation = joined.from(Participation.class);
      joined.select(where.literal(1)).where(where.equal(participation.get("studyRoom"), room),
          where.equal(participation.get("student").get("number"), studentNumber));
      return where.or(where.equal(room.get("tutorRole").get("student").get("number"), studentNumber),
          where.exists(joined));
    };
  }

  // the link is private: only the tutor and the students who joined see it
  private boolean canSeeLink(StudyRoom room, Long viewerNumber) {
    return room.getTutorRole().getStudent().getNumber().equals(viewerNumber)
        || room.getParticipations().stream()
            .anyMatch(participation -> participation.getStudent().getNumber().equals(viewerNumber));
  }

  // stored SCHEDULED and still inside the 48h confirmation window, so getStatus() isn't COMPLETED
  private static Specification<StudyRoom> activeRooms() {
    return (room, query, where) -> where.and(
        where.equal(room.get("status"), StudyRoomStatus.SCHEDULED),
        where.greaterThanOrEqualTo(room.get("endsAt"),
            LocalDateTime.now().minusHours(StudyRoom.CONFIRMATION_WINDOW_HOURS)));
  }

  public int countUpcoming(Long tutorNumber) {
    return studyRoomRepository.findUpcoming(tutorNumber, LocalDateTime.now()).size();
  }

  // achievements: the tutor's rooms with enough confirmed attendees to count
  public long countCounted(Long tutorNumber) {
    return studyRoomRepository.countWithAttendees(tutorNumber, Achievement.MIN_ATTENDEES);
  }

  // block account: the tutor's rooms that haven't started are cancelled, the block reason stays private
  @Transactional
  public int cancelUpcoming(Long tutorNumber) {
    List<StudyRoom> rooms = studyRoomRepository.findUpcomingWithParticipants(tutorNumber, LocalDateTime.now());
    rooms.forEach(room -> room.cancel(null));
    studyRoomRepository.saveAll(rooms);
    rooms.forEach(room -> notificationService.notifyAll(participantsOf(room), NotificationType.STUDYROOM_CANCELLED,
        NotificationTarget.STUDYROOM, room.getId(), roomParams(room)));
    return rooms.size();
  }

  @Transactional(readOnly = true)
  public List<ParticipantDTO> listParticipants(Long tutorNumber, Long roomId) {
    return getHostedRoom(tutorNumber, roomId).getParticipations().stream()
        .map(ParticipantDTO::from)
        .sorted(Comparator.comparing(ParticipantDTO::name))
        .toList();
  }

  @Transactional
  public StudyRoomDTO confirmAttendance(Long tutorNumber, Long roomId, Set<Long> attendeeNumbers) {
    StudyRoom room = getHostedRoom(tutorNumber, roomId);
    room.confirmAttendance(attendeeNumbers);
    StudyRoom saved = studyRoomRepository.save(room);
    List<Student> attendees = saved.getParticipations().stream()
        .filter(Participation::isAttended)
        .map(Participation::getStudent)
        .toList();
    Map<String, Object> params = roomParams(saved);
    params.put("tutor", saved.getTutorRole().getStudent().getName());
    notificationService.notifyAll(attendees, NotificationType.STUDYROOM_RATING_OPEN, NotificationTarget.STUDYROOM,
        saved.getId(), params);
    eventPublisher.publishEvent(new TutorActivityEvent(saved.getTutorRole().getStudent()));
    if (!attendees.isEmpty()) {
      Map<Long, Action> activities = new HashMap<>();
      attendees.forEach(attendee -> activities.put(attendee.getNumber(), Action.ROOM_ATTENDED));
      activities.put(tutorNumber, Action.ROOM_HOSTED);
      eventPublisher.publishEvent(new MissionActivityEvent(activities));
    }
    return StudyRoomDTO.from(saved);
  }

  @Transactional
  public StudyRoomDTO join(Student student, Long roomId) {
    // locked so two students joining the last place at the same time don't both get in
    StudyRoom room = studyRoomRepository.findLockedById(roomId)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
    Long studentNumber = student.getNumber();

    // Let the model report own-room and already-joined errors even if eligibility has changed.
    if (!canSeeLink(room, studentNumber) && !isEligible(studentNumber, room)) {
      throw new StudyMatchException(ErrorCode.NOT_ELIGIBLE_FOR_STUDYROOM);
    }

    // a student can't be in two rooms at the same time, whether they joined one or host it
    List<StudyRoom> overlapping = new ArrayList<>();
    overlapping.addAll(studyRoomRepository.findJoinedOverlapping(studentNumber, roomId, room.getStartsAt(),
        room.getEndsAt()));
    studyRoomRepository.findOverlapping(studentNumber, room.getStartsAt(), room.getEndsAt()).stream()
        .filter(other -> !roomId.equals(other.getId()))
        .forEach(overlapping::add);
    if (!overlapping.isEmpty()) {
      StudyRoom conflict = overlapping.get(0);
      throw new StudyMatchException(ErrorCode.JOINED_STUDYROOM_OVERLAP, Map.of(
          "id", conflict.getId(),
          "subject", conflict.getTutorRole().getSubject().getName(),
          "startsAt", conflict.getStartsAt().toString(),
          "endsAt", conflict.getEndsAt().toString()));
    }

    // the model checks it's open, not started, not the tutor, not already joined, and not full
    room.join(student);
    // notifying the tutor comes with notifications (#144)
    return StudyRoomDTO.from(studyRoomRepository.save(room));
  }

  @Transactional
  public StudyRoomDTO leave(Student student, Long roomId) {
    StudyRoom room = studyRoomRepository.findById(roomId)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
    // the model checks it's still open, not started, and the student is a participant
    room.leave(student);
    StudyRoom saved = studyRoomRepository.save(room);
    Map<String, Object> params = roomParams(saved);
    params.put("student", student.getName());
    params.put("number", student.getNumber());
    notificationService.notify(saved.getTutorRole().getStudent(), NotificationType.STUDYROOM_LEFT,
        NotificationTarget.STUDYROOM, saved.getId(), params);
    // the link is null now: the student isn't in the room anymore
    return StudyRoomDTO.from(saved, false);
  }

  // cancel StudyRoom (#53): a tutor cancels their room before it starts, with an optional reason
  @Transactional
  public StudyRoomDTO cancel(Long tutorNumber, Long roomId, String reason) {
    StudyRoom room = getHostedRoom(tutorNumber, roomId);
    // the model checks it's still open and not started
    room.cancel(reason);
    StudyRoom saved = studyRoomRepository.save(room);
    // the reason only when the tutor gave one
    Map<String, Object> params = roomParams(saved);
    if (saved.getCancellationReason() != null) {
      params.put("reason", saved.getCancellationReason());
    }
    notificationService.notifyAll(participantsOf(saved), NotificationType.STUDYROOM_CANCELLED,
        NotificationTarget.STUDYROOM, saved.getId(), params);
    return StudyRoomDTO.from(saved);
  }

  private static List<Student> participantsOf(StudyRoom room) {
    return room.getParticipations().stream().map(Participation::getStudent).toList();
  }

  // what every notification about a room says, a new map so each use case can add its own
  private static Map<String, Object> roomParams(StudyRoom room) {
    Map<String, Object> params = new HashMap<>();
    params.put("subject", room.getTutorRole().getSubject().getName());
    params.put("startsAt", room.getStartsAt().toString());
    return params;
  }

  // only the tutor who hosts the room can see who joined and confirm it
  private StudyRoom getHostedRoom(Long tutorNumber, Long roomId) {
    StudyRoom room = studyRoomRepository.findById(roomId)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
    if (!room.getTutorRole().getStudent().getNumber().equals(tutorNumber)) {
      throw new StudyMatchException(ErrorCode.ACCESS_DENIED);
    }
    return room;
  }

  // the calendar: the rooms the student joined or hosts in the period, not cancelled ones
  @Transactional(readOnly = true)
  public List<CalendarEventDTO> calendarOf(Long studentNumber, CalendarQueryDTO query) {
    return studyRoomRepository.findOfStudentBetween(studentNumber, query.start(), query.end()).stream()
        .map(CalendarEventDTO::from)
        .toList();
  }

}
