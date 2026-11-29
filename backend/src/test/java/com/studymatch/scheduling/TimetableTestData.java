package com.studymatch.scheduling;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Random;

import com.studymatch.scheduling.TimetableProblem.Course;
import com.studymatch.scheduling.TimetableProblem.Room;

// random semesters from a seed, built around a planted timetable so every one has a valid answer
public final class TimetableTestData {

  public static final int DAYS = 5;
  public static final int SLOTS_PER_DAY = 24;
  public static final int THEORY = 0;
  public static final int LAB = 1;

  private static final int[] THEORY_CAPACITIES = { 30, 40, 60, 80 };
  private static final int[] LAB_CAPACITIES = { 24, 30, 40 };
  // session lengths in half hours: 1 h, 1 h 30, 2 h, 3 h
  private static final int[] LENGTHS = { 2, 3, 4, 4, 6 };

  // degrees x years x sections are the student sets; spare: chance a teacher is also free in a slot
  // they don't teach in; shared: chance a subject is taught to the same year of a second degree too
  public record Shape(int degrees, int years, int sections, int subjects, int sessions, int rooms, int teachers,
      double labShare, double spare, double shared) {
  }

  public static final Shape SMALL = new Shape(1, 1, 2, 3, 2, 3, 4, 0.3, 0.5, 0);
  public static final Shape DEPARTMENT = new Shape(1, 3, 2, 5, 2, 10, 20, 0.3, 0.5, 0);
  public static final Shape UNIVERSITY = new Shape(3, 3, 2, 6, 2, 25, 60, 0.3, 0.5, 0);

  // the generated problem, and the planted answer that proves it can be solved
  public record Generated(TimetableProblem problem, Timetable planted, int teachers) {
  }

  private TimetableTestData() {
  }

  public static Generated generate(Shape shape, long seed) {
    Random random = new Random(seed);
    for (int attempt = 0; attempt < 50; attempt++) {
      Generated g = tryGenerate(shape, random);
      if (g != null) {
        return g;
      }
    }
    throw new IllegalStateException("couldn't plant a timetable for " + shape + ", seed " + seed);
  }

  private static Generated tryGenerate(Shape shape, Random random) {
    List<Room> rooms = new ArrayList<>();
    for (int r = 0; r < shape.rooms(); r++) {
      boolean lab = r % 4 == 3;
      int[] capacities = lab ? LAB_CAPACITIES : THEORY_CAPACITIES;
      rooms.add(new Room(capacities[random.nextInt(capacities.length)], lab ? LAB : THEORY));
    }
    int teachers = shape.teachers();
    int sets = shape.degrees() * shape.years() * shape.sections();
    int[] setSize = new int[sets];
    for (int s = 0; s < sets; s++) {
      setSize[s] = 18 + random.nextInt(15);
    }

    // every subject of every degree and year, with its sections and weekly sessions
    List<Course> courses = new ArrayList<>();
    for (int degree = 0; degree < shape.degrees(); degree++) {
      for (int year = 0; year < shape.years(); year++) {
        for (int subject = 0; subject < shape.subjects(); subject++) {
          int other = -1;
          if (shape.degrees() > 1 && random.nextDouble() < shape.shared()) {
            other = (degree + 1 + random.nextInt(shape.degrees() - 1)) % shape.degrees();
          }
          int[] lengths = new int[shape.sessions()];
          boolean[] labs = new boolean[shape.sessions()];
          for (int i = 0; i < shape.sessions(); i++) {
            lengths[i] = LENGTHS[random.nextInt(LENGTHS.length)];
            labs[i] = i > 0 && random.nextDouble() < shape.labShare() * shape.sessions() / (shape.sessions() - 1.0);
          }
          for (int section = 0; section < shape.sections(); section++) {
            int teacher = random.nextInt(teachers);
            int set = teachers + set(shape, degree, year, section);
            int students = setSize[set - teachers];
            int[] people = { teacher, set };
            if (other >= 0) {
              int second = teachers + set(shape, other, year, section);
              students = Math.min(setSize[set - teachers] + setSize[second - teachers], 80);
              people = new int[] { teacher, set, second };
            }
            for (int i = 0; i < shape.sessions(); i++) {
              int type = labs[i] ? LAB : THEORY;
              courses.add(new Course(lengths[i], type == LAB ? Math.min(students, 40) : students, type, people));
            }
          }
        }
      }
    }

    // plant: every course at a random free place
    int persons = teachers + sets;
    int[][] personBusy = new int[persons][DAYS];
    int[][] roomBusy = new int[rooms.size()][DAYS];
    int[] plantedRoom = new int[courses.size()];
    int[] plantedStart = new int[courses.size()];
    Integer[] order = new Integer[courses.size()];
    Arrays.setAll(order, i -> i);
    Collections.shuffle(Arrays.asList(order), random);
    for (int c : order) {
      Course course = courses.get(c);
      List<int[]> options = new ArrayList<>();
      for (int r = 0; r < rooms.size(); r++) {
        if (rooms.get(r).type() != course.roomType() || rooms.get(r).capacity() < course.students()) {
          continue;
        }
        for (int d = 0; d < DAYS; d++) {
          for (int s = 0; s + course.length() <= SLOTS_PER_DAY; s++) {
            int b = ((1 << course.length()) - 1) << s;
            boolean ok = (roomBusy[r][d] & b) == 0;
            for (int p : course.people()) {
              ok &= (personBusy[p][d] & b) == 0;
            }
            if (ok) {
              options.add(new int[] { r, d, s });
            }
          }
        }
      }
      if (options.isEmpty()) {
        return null;
      }
      int[] pick = options.get(random.nextInt(options.size()));
      int b = ((1 << course.length()) - 1) << pick[2];
      roomBusy[pick[0]][pick[1]] |= b;
      for (int p : course.people()) {
        personBusy[p][pick[1]] |= b;
      }
      plantedRoom[c] = pick[0];
      plantedStart[c] = pick[1] * SLOTS_PER_DAY + pick[2];
    }

    // teachers: their planted slots plus some spare ones; student sets are free all week
    int all = (1 << SLOTS_PER_DAY) - 1;
    int[][] availability = new int[persons][DAYS];
    for (int p = 0; p < persons; p++) {
      for (int d = 0; d < DAYS; d++) {
        if (p >= teachers) {
          availability[p][d] = all;
          continue;
        }
        int mask = personBusy[p][d];
        for (int s = 0; s < SLOTS_PER_DAY; s++) {
          if (random.nextDouble() < shape.spare()) {
            mask |= 1 << s;
          }
        }
        availability[p][d] = mask;
      }
    }
    TimetableProblem problem = new TimetableProblem(DAYS, SLOTS_PER_DAY, rooms, courses, availability);
    return new Generated(problem, new Timetable(plantedRoom, plantedStart), teachers);
  }

  private static int set(Shape shape, int degree, int year, int section) {
    return (degree * shape.years() + year) * shape.sections() + section;
  }

}
