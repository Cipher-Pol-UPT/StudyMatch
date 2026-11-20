package com.studymatch.matching;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

import com.studymatch.matching.MatchingProblem.Member;

// the baseline: place the students one by one where they add the least cost, never going back
public final class GreedyMatching implements MatchingAlgorithm {

  // new random orders to try before deciding the separations can't be met
  static final int MAX_ATTEMPTS = 20;

  // one pass needs far fewer evaluations than any budget, so the budget isn't used
  @Override
  public Grouping solve(MatchingProblem problem, long maxEvaluations, Random random) {
    List<Set<Integer>> conflicts = conflicts(problem);
    for (int attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      int[] groupOf = place(problem, conflicts, random);
      if (groupOf != null) {
        return new Grouping(groupOf, problem.getGroupCount());
      }
    }
    throw new IllegalStateException("the separations leave no valid grouping");
  }

  // null when a student ends up with nowhere to go
  private static int[] place(MatchingProblem problem, List<Set<Integer>> conflicts, Random random) {
    int groups = problem.getGroupCount();
    int[] capacity = problem.groupSizes();
    List<List<Integer>> members = new ArrayList<>();
    for (int group = 0; group < groups; group++) {
      members.add(new ArrayList<>());
    }
    int[] groupOf = new int[problem.size()];

    for (int student : placingOrder(problem, conflicts, random)) {
      int best = -1;
      double bestIncrease = Double.POSITIVE_INFINITY;
      int start = random.nextInt(groups);
      for (int i = 0; i < groups; i++) {
        int group = (start + i) % groups;
        List<Integer> current = members.get(group);
        if (current.size() >= capacity[group] || current.stream().anyMatch(conflicts.get(student)::contains)) {
          continue;
        }
        List<Integer> joined = new ArrayList<>(current);
        joined.add(student);
        double increase = groupCost(problem, joined) - groupCost(problem, current);
        if (increase < bestIncrease) {
          best = group;
          bestIncrease = increase;
        }
      }
      if (best == -1) {
        return null;
      }
      members.get(best).add(student);
      groupOf[student] = best;
    }
    return groupOf;
  }

  // most separations first, they're the hardest to place late; random among equals
  private static List<Integer> placingOrder(MatchingProblem problem, List<Set<Integer>> conflicts, Random random) {
    List<Integer> order = new ArrayList<>();
    for (int student = 0; student < problem.size(); student++) {
      order.add(student);
    }
    Collections.shuffle(order, random);
    order.sort(Comparator.comparingInt((Integer student) -> conflicts.get(student).size()).reversed());
    return order;
  }

  private static List<Set<Integer>> conflicts(MatchingProblem problem) {
    List<Set<Integer>> conflicts = new ArrayList<>();
    for (int student = 0; student < problem.size(); student++) {
      conflicts.add(new HashSet<>());
    }
    for (int[] pair : problem.getSeparations()) {
      conflicts.get(pair[0]).add(pair[1]);
      conflicts.get(pair[1]).add(pair[0]);
    }
    return conflicts;
  }

  private static double groupCost(MatchingProblem problem, List<Integer> students) {
    List<Member> members = students.stream().map(problem::member).toList();
    return MatchingCost.groupCost(problem, members);
  }

}
