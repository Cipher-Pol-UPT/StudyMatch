package com.studymatch.scheduling;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Random;

import org.junit.jupiter.api.Test;

import com.studymatch.scheduling.TimetableProblem.Course;
import com.studymatch.scheduling.TimetableProblem.Room;
import com.studymatch.scheduling.TimetableTestData.Generated;
import com.studymatch.scheduling.TimetableTestData.Shape;

// not a test: runs the solver on generated semesters. Run one with
// ./mvnw test -Djacoco.skip=true -Dtest='TimetableBenchmark#sizeTest'. The results are in docs/scheduling.md
class TimetableBenchmark {

  private static final String[] DAY_NAMES = { "Mon", "Tue", "Wed", "Thu", "Fri" };
  // semesters nobody tuned on (tuning uses seeds 101-105)
  private static final long FIRST_UNSEEN_SEED = 201;
  private static final Path OUT = Path.of("target", "timetable");

  // the issue's size test: a university-sized semester at 30 s, 2 min and 10 min
  @Test
  void sizeTest() throws IOException {
    List<String> rows = new ArrayList<>();
    for (long seed = FIRST_UNSEEN_SEED; seed < FIRST_UNSEEN_SEED + 3; seed++) {
      Generated g = TimetableTestData.generate(TimetableTestData.UNIVERSITY, seed);
      for (int seconds : new int[] { 30, 120, 600 }) {
        rows.add(run("lns", new LnsSolver(), g, seed, Duration.ofSeconds(seconds)));
      }
    }
    write("size-test.csv", rows);
  }

  // the default limit (#345): 10 s against 30 s on the five unseen university semesters
  @Test
  void defaultLimit() throws IOException {
    List<String> rows = new ArrayList<>();
    for (long seed = FIRST_UNSEEN_SEED; seed < FIRST_UNSEEN_SEED + 5; seed++) {
      Generated g = TimetableTestData.generate(TimetableTestData.UNIVERSITY, seed);
      for (int seconds : new int[] { 10, 30 }) {
        rows.add(run("lns", new LnsSolver(), g, seed, Duration.ofSeconds(seconds)));
      }
    }
    write("default-limit.csv", rows);
  }

  // the tuned solver, the same port with the Python settings, and plain backtracking, on unseen semesters
  @Test
  void compareFinal() throws IOException {
    Map<String, TimetableSolver> solvers = new LinkedHashMap<>();
    solvers.put("lns", new LnsSolver());
    solvers.put("lns python settings", new LnsSolver(LnsSolver.PYTHON));
    solvers.put("backtracking", new BacktrackingSolver());
    List<String> rows = new ArrayList<>();
    for (Shape shape : shapes()) {
      for (long seed = FIRST_UNSEEN_SEED; seed < FIRST_UNSEEN_SEED + 5; seed++) {
        Generated g = TimetableTestData.generate(shape, seed);
        for (Map.Entry<String, TimetableSolver> solver : solvers.entrySet()) {
          rows.add(run(solver.getKey(), solver.getValue(), g, seed, Duration.ofSeconds(seconds(shape))));
        }
      }
    }
    write("final.csv", rows);
  }

  // shared subjects: a fifth of the subjects are also taught to a second degree
  @Test
  void compareShared() throws IOException {
    Shape shared = new Shape(3, 3, 2, 6, 2, 25, 60, 0.3, 0.5, 0.2);
    List<String> rows = new ArrayList<>();
    for (long seed = FIRST_UNSEEN_SEED; seed < FIRST_UNSEEN_SEED + 5; seed++) {
      rows.add(run("lns", new LnsSolver(), TimetableTestData.generate(shared, seed), seed, Duration.ofSeconds(30)));
    }
    write("shared.csv", rows);
  }

  // the same semesters in the Python solver's format, for it and for the CP-SAT reference
  @Test
  void exportForPython() throws IOException {
    Files.createDirectories(OUT.resolve("cases"));
    for (Shape shape : shapes()) {
      if (shape.shared() > 0) {
        continue;
      }
      for (long seed = FIRST_UNSEEN_SEED; seed < FIRST_UNSEEN_SEED + 5; seed++) {
        Generated g = TimetableTestData.generate(shape, seed);
        Files.writeString(OUT.resolve("cases").resolve(name(shape) + "-" + seed + ".json"), toPython(g));
      }
    }
  }

  static List<Shape> shapes() {
    return List.of(TimetableTestData.SMALL, TimetableTestData.DEPARTMENT, TimetableTestData.UNIVERSITY);
  }

  static int seconds(Shape shape) {
    return shape == TimetableTestData.UNIVERSITY ? 30 : shape == TimetableTestData.DEPARTMENT ? 10 : 3;
  }

  static String name(Shape shape) {
    if (shape == TimetableTestData.SMALL) {
      return "small";
    }
    if (shape == TimetableTestData.DEPARTMENT) {
      return "department";
    }
    if (shape == TimetableTestData.UNIVERSITY) {
      return "university";
    }
    return shape.toString();
  }

  static String run(String label, TimetableSolver solver, Generated g, long seed, Duration limit) {
    long start = System.nanoTime();
    TimetableBudget budget = TimetableBudget.time(limit);
    Optional<Timetable> answer = solver.solve(g.problem(), budget, new Random(seed));
    double seconds = (System.nanoTime() - start) / 1e9;
    boolean valid = answer.isPresent() && TimetableCost.isValid(g.problem(), answer.get());
    String penalty = valid ? String.valueOf(TimetableCost.penalty(g.problem(), answer.get()).total()) : "";
    String row = String.format(Locale.ROOT, "%s,%d,%d,%d,%s,%s,%.2f,%d", label, g.problem().courseCount(), seed,
        limit.toSeconds(), valid, penalty, seconds, budget.nodes());
    System.out.println(row);
    return row;
  }

  static void write(String file, List<String> rows) throws IOException {
    Files.createDirectories(OUT);
    List<String> lines = new ArrayList<>();
    lines.add("solver,courses,seed,limit_s,valid,penalty,seconds,nodes");
    lines.addAll(rows);
    Files.write(OUT.resolve(file), lines);
  }

  // the Python format: one teacher (people[0]) and one group (people[1]) per course, slot starts in
  // quarter hours so its "next block starts 2 later" rule means the next half hour
  static String toPython(Generated g) {
    TimetableProblem p = g.problem();
    StringBuilder json = new StringBuilder("{\"name\": \"studymatch\", \"slots\": [");
    for (int d = 0; d < p.days(); d++) {
      for (int s = 0; s < p.slotsPerDay(); s++) {
        json.append(d + s == 0 ? "" : ", ").append("{\"day\": \"").append(DAY_NAMES[d]).append("\", \"start\": ")
            .append(32 + 2 * s).append('}');
      }
    }
    json.append("], \"rooms\": [");
    for (int r = 0; r < p.roomCount(); r++) {
      Room room = p.rooms().get(r);
      json.append(r == 0 ? "" : ", ").append("{\"id\": \"R").append(r).append("\", \"capacity\": ")
          .append(room.capacity()).append(", \"type\": \"").append(room.type() == TimetableTestData.LAB ? "lab" : "theory")
          .append("\"}");
    }
    json.append("], \"courses\": [");
    for (int c = 0; c < p.courseCount(); c++) {
      Course course = p.course(c);
      int[] people = course.people();
      json.append(c == 0 ? "" : ", ").append("{\"id\": \"C").append(c).append("\", \"teacher\": \"T").append(people[0])
          .append("\", \"group\": \"G").append(people[1]).append("\", \"students\": ").append(course.students())
          .append(", \"room_type\": \"").append(course.roomType() == TimetableTestData.LAB ? "lab" : "theory")
          .append("\", \"duration\": ").append(course.length()).append('}');
    }
    json.append("], \"availability\": {");
    for (int t = 0; t < g.teachers(); t++) {
      json.append(t == 0 ? "" : ", ").append("\"T").append(t).append("\": [");
      boolean first = true;
      for (int d = 0; d < p.days(); d++) {
        for (int s = 0; s < p.slotsPerDay(); s++) {
          if ((p.availability(t, d) >> s & 1) != 0) {
            json.append(first ? "" : ", ").append(d * p.slotsPerDay() + s);
            first = false;
          }
        }
      }
      json.append(']');
    }
    return json.append("}}").toString();
  }

}
