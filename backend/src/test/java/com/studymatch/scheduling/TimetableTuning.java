package com.studymatch.scheduling;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;

import org.junit.jupiter.api.Test;

import com.studymatch.scheduling.LnsSolver.Settings;
import com.studymatch.scheduling.TimetableTestData.Generated;
import com.studymatch.scheduling.TimetableTestData.Shape;

// not a test: tries solver settings on the tuning semesters (seeds 101-105) with a fixed number of nodes, so
// the results don't depend on how busy the machine is. Run with
// ./mvnw test -Djacoco.skip=true -Dtest='TimetableTuning#neighbourhoods'
class TimetableTuning {

  private static final long FIRST_SEED = 101;
  private static final int SEEDS = 5;
  private static final Path OUT = Path.of("target", "timetable");

  private static Settings with(Settings s, String field, double value) {
    return new Settings(
        field.equals("searchShare") ? value : s.searchShare(),
        field.equals("repairNodes") ? (int) value : s.repairNodes(),
        field.equals("startFree") ? (int) value : s.startFree(),
        field.equals("minFree") ? (int) value : s.minFree(),
        field.equals("personShare") ? value : s.personShare(),
        field.equals("dayShare") ? value : s.dayShare(),
        field.equals("proofStart") ? value : s.proofStart(),
        field.equals("proofLength") ? value : s.proofLength(),
        field.equals("proofStall") ? (int) value : s.proofStall(),
        field.equals("lateAcceptance") ? (int) value : s.lateAcceptance());
  }

  // the defaults alone: the reference for a change that should only make it faster
  @Test
  void baseline() throws IOException {
    compare(Map.of("defaults", LnsSolver.DEFAULTS), "baseline.csv");
  }

  // penalty against budget on two tuning semesters, to see whether the search is still improving
  @Test
  void convergence() {
    for (Shape shape : List.of(TimetableTestData.DEPARTMENT, TimetableTestData.UNIVERSITY)) {
      for (long seed = FIRST_SEED; seed < FIRST_SEED + 2; seed++) {
        Generated g = TimetableTestData.generate(shape, seed);
        StringBuilder line = new StringBuilder("CONVERGENCE " + TimetableBenchmark.name(shape) + " " + seed);
        for (long nodes : new long[] { 250_000, 500_000, 1_000_000, 2_000_000, 4_000_000, 8_000_000 }) {
          Timetable t = new LnsSolver().solve(g.problem(), TimetableBudget.nodes(nodes), new Random(seed))
              .orElseThrow();
          line.append(" | ").append(nodes / 1000).append("k ").append(TimetableCost.penalty(g.problem(), t).total());
        }
        System.out.println(line);
      }
    }
  }

  @Test
  void lateAcceptance() throws IOException {
    Map<String, Settings> variants = new LinkedHashMap<>();
    for (int length : new int[] { 0, 10, 50, 200, 1000 }) {
      variants.put("late acceptance " + length, with(LnsSolver.DEFAULTS, "lateAcceptance", length));
    }
    compare(variants, "late-acceptance.csv");
  }

  @Test
  void repairSize() throws IOException {
    Map<String, Settings> variants = new LinkedHashMap<>();
    for (int nodes : new int[] { 25, 50, 100, 200, 500 }) {
      variants.put("repairNodes " + nodes, with(LnsSolver.DEFAULTS, "repairNodes", nodes));
    }
    compare(variants, "repair-size.csv");
  }

  @Test
  void neighbourhoods() throws IOException {
    Map<String, Settings> variants = new LinkedHashMap<>();
    double[][] mixes = { { 0.4, 0.3 }, { 0, 0 }, { 1, 0 }, { 0, 1 }, { 0.6, 0.2 }, { 0.2, 0.5 } };
    for (double[] mix : mixes) {
      variants.put("person " + mix[0] + " day " + mix[1],
          with(with(LnsSolver.DEFAULTS, "personShare", mix[0]), "dayShare", mix[1]));
    }
    compare(variants, "neighbourhoods.csv");
  }

  @Test
  void freedCourses() throws IOException {
    Map<String, Settings> variants = new LinkedHashMap<>();
    for (int[] sizes : new int[][] { { 6, 4 }, { 4, 2 }, { 10, 6 }, { 16, 10 } }) {
      variants.put("start " + sizes[0] + " min " + sizes[1],
          with(with(LnsSolver.DEFAULTS, "startFree", sizes[0]), "minFree", sizes[1]));
    }
    compare(variants, "freed.csv");
  }

  @Test
  void phases() throws IOException {
    Map<String, Settings> variants = new LinkedHashMap<>();
    variants.put("defaults", LnsSolver.DEFAULTS);
    variants.put("no proof search", with(LnsSolver.DEFAULTS, "proofStart", 2));
    variants.put("first search 0.02", with(LnsSolver.DEFAULTS, "searchShare", 0.02));
    variants.put("first search 0.15", with(LnsSolver.DEFAULTS, "searchShare", 0.15));
    compare(variants, "phases.csv");
  }

  // every variant on every tuning semester; prints the average penalty per shape
  static void compare(Map<String, Settings> variants, String file) throws IOException {
    List<String> rows = new ArrayList<>();
    Map<Shape, Long> budgets = new LinkedHashMap<>();
    budgets.put(TimetableTestData.DEPARTMENT, 1_000_000L);
    budgets.put(TimetableTestData.UNIVERSITY, 3_000_000L);
    for (Map.Entry<String, Settings> variant : variants.entrySet()) {
      StringBuilder summary = new StringBuilder(variant.getKey());
      for (Map.Entry<Shape, Long> budget : budgets.entrySet()) {
        double total = 0;
        for (long seed = FIRST_SEED; seed < FIRST_SEED + SEEDS; seed++) {
          Generated g = TimetableTestData.generate(budget.getKey(), seed);
          long start = System.nanoTime();
          Timetable t = new LnsSolver(variant.getValue())
              .solve(g.problem(), TimetableBudget.nodes(budget.getValue()), new Random(seed)).orElseThrow();
          int penalty = TimetableCost.penalty(g.problem(), t).total();
          total += penalty;
          rows.add(String.format(Locale.ROOT, "%s,%s,%d,%d,%.2f", variant.getKey(),
              TimetableBenchmark.name(budget.getKey()), seed, penalty, (System.nanoTime() - start) / 1e9));
        }
        summary.append(String.format(Locale.ROOT, " | %s %.1f", TimetableBenchmark.name(budget.getKey()),
            total / SEEDS));
      }
      System.out.println("TUNING " + summary);
    }
    List<String> lines = new ArrayList<>();
    lines.add("variant,shape,seed,penalty,seconds");
    lines.addAll(rows);
    Files.createDirectories(OUT);
    Files.write(OUT.resolve(file), lines);
  }

}
