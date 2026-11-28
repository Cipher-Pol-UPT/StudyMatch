package com.studymatch.scheduling;

import java.util.Arrays;

// one answer: course c is in room rooms[c] from slot starts[c] (day * slotsPerDay + slot)
public final class Timetable {

  private final int[] rooms;
  private final int[] starts;

  public Timetable(int[] rooms, int[] starts) {
    if (rooms.length != starts.length) {
      throw new IllegalArgumentException("one room and one start per course");
    }
    this.rooms = rooms.clone();
    this.starts = starts.clone();
  }

  public int courseCount() {
    return rooms.length;
  }

  public int room(int c) {
    return rooms[c];
  }

  public int start(int c) {
    return starts[c];
  }

  public int day(int c, int slotsPerDay) {
    return starts[c] / slotsPerDay;
  }

  public int slot(int c, int slotsPerDay) {
    return starts[c] % slotsPerDay;
  }

  @Override
  public boolean equals(Object other) {
    return other instanceof Timetable t && Arrays.equals(rooms, t.rooms) && Arrays.equals(starts, t.starts);
  }

  @Override
  public int hashCode() {
    return 31 * Arrays.hashCode(rooms) + Arrays.hashCode(starts);
  }

  @Override
  public String toString() {
    return "Timetable[rooms=" + Arrays.toString(rooms) + ", starts=" + Arrays.toString(starts) + "]";
  }

}
