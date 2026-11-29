package com.studymatch.scheduling;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import com.studymatch.scheduling.TimetableMapper.CourseKey;

// where one published session can go with the rest fixed: every start and room, checked by TimetableCost
public final class MoveOptions {

  // where a course is in the published timetable
  public record Placement(Long roomId, DayOfWeek day, LocalTime start) {
  }

  public record Option(Long roomId, DayOfWeek day, LocalTime start, LocalTime end, int penalty) {
  }

  private final TimetableMapper mapper;
  private final TimetableProblem problem;
  private final Placement current;
  private final int[] rooms;
  private final int[] starts;
  private final int moved;

  // placed is every published session the mapper has a course for; one it can't place is left out of the problem
  private MoveOptions(TimetableMapper mapper, Map<CourseKey, Placement> placed, CourseKey movedKey) {
    this.mapper = mapper;
    this.current = placed.get(movedKey);
    List<Integer> kept = new ArrayList<>();
    List<Integer> keptRooms = new ArrayList<>();
    List<Integer> keptStarts = new ArrayList<>();
    int movedIndex = -1;
    for (int c = 0; c < mapper.courses().size(); c++) {
      CourseKey key = mapper.courses().get(c);
      Placement placement = placed.get(key);
      int room = placement == null ? -1 : roomIndex(placement.roomId());
      int start = placement == null ? -1 : startOf(placement.day(), placement.start());
      if (key.equals(movedKey)) {
        movedIndex = kept.size();
      } else if (room < 0 || start < 0) {
        continue;
      }
      kept.add(c);
      keptRooms.add(room);
      keptStarts.add(start);
    }
    this.moved = movedIndex;
    this.problem = movedIndex < 0 ? null : subProblem(kept);
    this.rooms = keptRooms.stream().mapToInt(Integer::intValue).toArray();
    this.starts = keptStarts.stream().mapToInt(Integer::intValue).toArray();
  }

  // the best room of each start (the class's own on a tie), the lowest penalties first
  public static List<Option> find(TimetableMapper mapper, Map<CourseKey, Placement> placed, CourseKey moved,
      int max) {
    MoveOptions search = new MoveOptions(mapper, placed, moved);
    if (search.problem == null) {
      return List.of();
    }
    List<Option> options = new ArrayList<>();
    for (int start = 0; start < search.problem.slots(); start++) {
      Option best = null;
      for (int room = 0; room < search.problem.roomCount(); room++) {
        Optional<Option> option = search.at(room, start);
        if (option.isPresent() && (best == null || option.get().penalty() < best.penalty()
            || option.get().penalty() == best.penalty() && search.isCurrentRoom(option.get().roomId()))) {
          best = option.get();
        }
      }
      if (best != null) {
        options.add(best);
      }
    }
    return options.stream()
        .sorted(Comparator.comparingInt(Option::penalty).thenComparing(Option::day).thenComparing(Option::start))
        .limit(max)
        .toList();
  }

  // one place Staff picked, empty when it breaks a rule or is where the session already is
  public static Optional<Option> check(TimetableMapper mapper, Map<CourseKey, Placement> placed, CourseKey moved,
      Placement candidate) {
    MoveOptions search = new MoveOptions(mapper, placed, moved);
    int room = search.roomIndex(candidate.roomId());
    int start = startOf(candidate.day(), candidate.start());
    if (search.problem == null || room < 0 || start < 0) {
      return Optional.empty();
    }
    return search.at(room, start);
  }

  private Optional<Option> at(int room, int start) {
    Long roomId = mapper.rooms().get(room).getId();
    DayOfWeek day = DayOfWeek.of(start / problem.slotsPerDay() + 1);
    LocalTime time = TimetableMapper.timeOf(start % problem.slotsPerDay());
    if (isCurrentRoom(roomId) && day.equals(current.day()) && time.equals(current.start())) {
      return Optional.empty();
    }
    int[] tryRooms = rooms.clone();
    int[] tryStarts = starts.clone();
    tryRooms[moved] = room;
    tryStarts[moved] = start;
    Timetable timetable = new Timetable(tryRooms, tryStarts);
    // the other classes may break rules already, that's their own request
    boolean fits = TimetableCost.violations(problem, timetable).stream()
        .noneMatch(v -> v.course() == moved || v.other() == moved);
    if (!fits) {
      return Optional.empty();
    }
    LocalTime end = TimetableMapper.timeOf(start % problem.slotsPerDay() + problem.course(moved).length());
    return Optional.of(new Option(roomId, day, time, end, TimetableCost.penalty(problem, timetable).total()));
  }

  private boolean isCurrentRoom(Long roomId) {
    return current != null && roomId.equals(current.roomId());
  }

  // the same rooms, people and availability, with only the kept courses
  private TimetableProblem subProblem(List<Integer> kept) {
    TimetableProblem full = mapper.problem();
    int[][] availability = new int[mapper.teachers().size() + mapper.studentSets().size()][full.days()];
    for (int p = 0; p < availability.length; p++) {
      for (int d = 0; d < full.days(); d++) {
        availability[p][d] = full.availability(p, d);
      }
    }
    return new TimetableProblem(full.days(), full.slotsPerDay(), full.rooms(),
        kept.stream().map(full::course).toList(), availability);
  }

  private int roomIndex(Long roomId) {
    for (int r = 0; r < mapper.rooms().size(); r++) {
      if (mapper.rooms().get(r).getId().equals(roomId)) {
        return r;
      }
    }
    return -1;
  }

  // -1 outside Monday to Friday, 8:00 to 20:00
  private static int startOf(DayOfWeek dayOfWeek, LocalTime time) {
    int day = dayOfWeek.getValue() - 1;
    int slot = TimetableMapper.slotOf(time);
    if (day >= TimetableMapper.DAYS || slot < 0 || slot >= TimetableMapper.SLOTS_PER_DAY) {
      return -1;
    }
    return day * TimetableMapper.SLOTS_PER_DAY + slot;
  }

}
