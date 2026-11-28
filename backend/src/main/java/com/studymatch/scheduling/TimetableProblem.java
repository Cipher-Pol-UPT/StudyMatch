package com.studymatch.scheduling;

import java.util.Arrays;
import java.util.List;
import java.util.Objects;

// one semester's timetable as plain numbers: a room, a course or a person is just its index
public final class TimetableProblem {

  // a day's slots are one int, bit s is slot s
  public static final int MAX_SLOTS_PER_DAY = 31;

  public record Room(int capacity, int type) {
  }

  // people are the teacher and the student sets, the solver doesn't need to tell them apart
  public record Course(int length, int students, int roomType, int[] people) {

    public Course {
      people = people.clone();
    }

    @Override
    public int[] people() {
      return people.clone();
    }

    // records compare arrays by reference, so compare the people by content
    @Override
    public boolean equals(Object other) {
      return other instanceof Course course && length == course.length && students == course.students
          && roomType == course.roomType && Arrays.equals(people, course.people);
    }

    @Override
    public int hashCode() {
      return 31 * Objects.hash(length, students, roomType) + Arrays.hashCode(people);
    }

    @Override
    public String toString() {
      return "Course[length=" + length + ", students=" + students + ", roomType=" + roomType + ", people="
          + Arrays.toString(people) + "]";
    }

  }

  private final int days;
  private final int slotsPerDay;
  private final List<Room> rooms;
  private final List<Course> courses;
  // availability[person][day], bit s set when the person can be in slot s
  private final int[][] availability;
  private final int[][] people;

  public TimetableProblem(int days, int slotsPerDay, List<Room> rooms, List<Course> courses, int[][] availability) {
    if (days < 1 || slotsPerDay < 1 || slotsPerDay > MAX_SLOTS_PER_DAY) {
      throw new IllegalArgumentException("days and slots per day out of range: " + days + " x " + slotsPerDay);
    }
    this.days = days;
    this.slotsPerDay = slotsPerDay;
    this.rooms = List.copyOf(rooms);
    this.courses = List.copyOf(courses);
    this.availability = new int[availability.length][];
    for (int p = 0; p < availability.length; p++) {
      if (availability[p].length != days) {
        throw new IllegalArgumentException("person " + p + " needs one availability mask per day");
      }
      this.availability[p] = availability[p].clone();
      for (int d = 0; d < days; d++) {
        this.availability[p][d] &= dayMask();
      }
    }
    this.people = new int[courses.size()][];
    for (int c = 0; c < courses.size(); c++) {
      Course course = courses.get(c);
      if (course.length() < 1 || course.length() > slotsPerDay) {
        throw new IllegalArgumentException("course " + c + " has length " + course.length());
      }
      int[] list = course.people();
      if (list.length == 0 || Arrays.stream(list).distinct().count() != list.length
          || Arrays.stream(list).anyMatch(p -> p < 0 || p >= availability.length)) {
        throw new IllegalArgumentException("course " + c + " needs distinct, known people");
      }
      this.people[c] = list;
    }
  }

  public int days() {
    return days;
  }

  public int slotsPerDay() {
    return slotsPerDay;
  }

  public int slots() {
    return days * slotsPerDay;
  }

  // every slot of one day
  public int dayMask() {
    return slotsPerDay == Integer.SIZE - 1 ? Integer.MAX_VALUE : (1 << slotsPerDay) - 1;
  }

  public List<Room> rooms() {
    return rooms;
  }

  public List<Course> courses() {
    return courses;
  }

  public Course course(int c) {
    return courses.get(c);
  }

  public int roomCount() {
    return rooms.size();
  }

  public int courseCount() {
    return courses.size();
  }

  public int personCount() {
    return availability.length;
  }

  // the course's people without a copy, for the solver's inner loops; never change it
  int[] peopleOf(int c) {
    return people[c];
  }

  public int availability(int person, int day) {
    return availability[person][day];
  }

  public boolean roomFits(int c, int room) {
    Course course = courses.get(c);
    Room r = rooms.get(room);
    return r.type() == course.roomType() && r.capacity() >= course.students();
  }

  // the course's slots when it starts at `slot`, or 0 when it would run past the end of the day
  public int block(int c, int slot) {
    int length = courses.get(c).length();
    if (slot < 0 || slot + length > slotsPerDay) {
      return 0;
    }
    return ((1 << length) - 1) << slot;
  }

  // the slots of `day` where the course can start: inside the day and every person free for all of it
  public int legalStarts(int c, int day) {
    int free = dayMask();
    for (int p : people[c]) {
      free &= availability[p][day];
    }
    int starts = 0;
    for (int s = 0; s + courses.get(c).length() <= slotsPerDay; s++) {
      int b = block(c, s);
      if ((free & b) == b) {
        starts |= 1 << s;
      }
    }
    return starts;
  }

}
