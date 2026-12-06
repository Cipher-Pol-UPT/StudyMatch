package com.studymatch.matching;

import static com.studymatch.matching.MatchingCost.AGREEABLENESS_WEIGHT;
import static com.studymatch.matching.MatchingCost.CONSCIENTIOUSNESS_WEIGHT;
import static com.studymatch.matching.MatchingCost.EMOTIONAL_STABILITY_MAX_RANGE;
import static com.studymatch.matching.MatchingCost.EMOTIONAL_STABILITY_WEIGHT;
import static com.studymatch.matching.MatchingCost.EXTRAVERSION_WEIGHT;
import static com.studymatch.matching.MatchingCost.LANGUAGE_WEIGHT;
import static com.studymatch.matching.MatchingCost.SIZE_WEIGHT;
import static com.studymatch.matching.MatchingProblem.EMOTIONAL_STABILITY;
import static com.studymatch.matching.MatchingProblem.HIGH_CONSCIENTIOUSNESS;
import static com.studymatch.matching.MatchingProblem.HIGH_EXTRAVERSION;
import static com.studymatch.matching.MatchingProblem.LOW_AGREEABLENESS;
import static com.studymatch.matching.MatchingProblem.LOW_CONSCIENTIOUSNESS;
import static com.studymatch.matching.MatchingProblem.LOW_EMOTIONAL_STABILITY;
import static com.studymatch.matching.MatchingProblem.TRAITS;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;

import com.studymatch.matching.MatchingProblem.Member;

// the cost of a grouping that changes by swaps and moves: only the two groups touched are recalculated. It runs for
// every step of every search, so it works on plain arrays and creates nothing per step
public final class TrackedCost {

  private final MatchingProblem problem;
  private final int[] groupOf;
  // each group's members in the order they joined, and how many there are
  private final int[][] members;
  private final int[] sizes;
  // the same members as bits, for the separation check
  private final long[][] memberBits;
  private final double[] penalties;
  private final double[][] traitMeans;
  private final double[][] traitSpreads;
  // NaN for a group where nobody has grades yet
  private final double[] levelMeans;
  private double total;

  // the two groups as they were before the last swap or move, so undo puts them back without recalculating
  private final int[] savedGroups = new int[2];
  private final int[][] savedMembers = new int[2][];
  private final int[] savedSizes = new int[2];
  private final double[] savedPenalties = new double[2];
  private final double[][] savedMeans = new double[2][TRAITS];
  private final double[][] savedSpreads = new double[2][TRAITS];
  private final double[] savedLevels = new double[2];
  private double savedTotal;
  private boolean undoable;

  public TrackedCost(MatchingProblem problem, Grouping grouping) {
    this.problem = problem;
    int groups = grouping.groupCount();
    this.groupOf = new int[problem.size()];
    this.members = new int[groups][];
    this.sizes = new int[groups];
    this.penalties = new double[groups];
    this.traitMeans = new double[TRAITS][groups];
    this.traitSpreads = new double[TRAITS][groups];
    this.levelMeans = new double[groups];
    this.memberBits = new long[groups][Bits.words(problem.size())];
    for (int group = 0; group < groups; group++) {
      // room for one more, so a move in doesn't have to grow it
      members[group] = new int[grouping.size(group) + 1];
    }
    for (int student = 0; student < problem.size(); student++) {
      groupOf[student] = grouping.groupOf(student);
      add(groupOf[student], student);
    }
    for (int group = 0; group < groups; group++) {
      refresh(group);
    }
    total = sum();
  }

  public double total() {
    return total;
  }

  public int groupOf(int student) {
    return groupOf[student];
  }

  public int size(int group) {
    return sizes[group];
  }

  public List<Integer> members(int group) {
    List<Integer> list = new ArrayList<>(sizes[group]);
    for (int index = 0; index < sizes[group]; index++) {
      list.add(members[group][index]);
    }
    return list;
  }

  // one member, by position in the group, without copying the group
  public int member(int group, int index) {
    return members[group][index];
  }

  // a member of a group picked with odds by its penalty, so the groups paying the most get worked on first
  public int memberOfCostlyGroup(Random random) {
    double sum = 0;
    for (double penalty : penalties) {
      sum += penalty;
    }
    int chosen = random.nextInt(penalties.length);
    if (sum > 0) {
      double spin = random.nextDouble() * sum;
      for (int group = 0; group < penalties.length && spin >= 0; group++) {
        spin -= penalties[group];
        chosen = group;
      }
    }
    return members[chosen][random.nextInt(sizes[chosen])];
  }

  // the same check as MatchingCost.canJoin, as bits: one AND per 64 students instead of a loop over the members
  public boolean canJoin(int student, int group, int leaving) {
    return !Bits.overlap(memberBits[group], problem.separationBits(student), leaving);
  }

  // returns the new total; swapping the same two again undoes it
  public double swap(int first, int second) {
    int firstGroup = groupOf[first];
    int secondGroup = groupOf[second];
    if (firstGroup == secondGroup) {
      undoable = false;
      return total;
    }
    save(firstGroup, secondGroup);
    remove(firstGroup, first);
    remove(secondGroup, second);
    add(firstGroup, second);
    add(secondGroup, first);
    groupOf[first] = secondGroup;
    groupOf[second] = firstGroup;
    return update(firstGroup, secondGroup);
  }

  // returns the new total; moving back undoes it
  public double move(int student, int group) {
    int from = groupOf[student];
    if (from == group) {
      undoable = false;
      return total;
    }
    save(from, group);
    remove(from, student);
    add(group, student);
    groupOf[student] = group;
    return update(from, group);
  }

  // takes back the last swap or move; only right after it, a second undo does nothing
  public void undo() {
    if (!undoable) {
      return;
    }
    restore(0);
    restore(1);
    total = savedTotal;
    undoable = false;
  }

  public Grouping grouping() {
    return new Grouping(groupOf, penalties.length);
  }

  private void save(int first, int second) {
    savedGroups[0] = first;
    savedGroups[1] = second;
    for (int slot = 0; slot < 2; slot++) {
      int group = savedGroups[slot];
      if (savedMembers[slot] == null || savedMembers[slot].length < sizes[group]) {
        savedMembers[slot] = new int[members[group].length];
      }
      System.arraycopy(members[group], 0, savedMembers[slot], 0, sizes[group]);
      savedSizes[slot] = sizes[group];
      savedPenalties[slot] = penalties[group];
      for (int trait = 0; trait < TRAITS; trait++) {
        savedMeans[slot][trait] = traitMeans[trait][group];
        savedSpreads[slot][trait] = traitSpreads[trait][group];
      }
      savedLevels[slot] = levelMeans[group];
    }
    savedTotal = total;
    undoable = true;
  }

  // the group's members and numbers as saved; the students who left come back and get their group again
  private void restore(int slot) {
    int group = savedGroups[slot];
    for (int index = 0; index < sizes[group]; index++) {
      Bits.clear(memberBits[group], members[group][index]);
    }
    if (members[group].length < savedSizes[slot]) {
      members[group] = new int[savedSizes[slot] + 1];
    }
    System.arraycopy(savedMembers[slot], 0, members[group], 0, savedSizes[slot]);
    sizes[group] = savedSizes[slot];
    for (int index = 0; index < sizes[group]; index++) {
      int student = members[group][index];
      Bits.set(memberBits[group], student);
      groupOf[student] = group;
    }
    penalties[group] = savedPenalties[slot];
    for (int trait = 0; trait < TRAITS; trait++) {
      traitMeans[trait][group] = savedMeans[slot][trait];
      traitSpreads[trait][group] = savedSpreads[slot][trait];
    }
    levelMeans[group] = savedLevels[slot];
  }

  // at the end, like a list
  private void add(int group, int student) {
    if (sizes[group] == members[group].length) {
      members[group] = Arrays.copyOf(members[group], sizes[group] * 2 + 1);
    }
    members[group][sizes[group]++] = student;
    Bits.set(memberBits[group], student);
  }

  // the ones after it move up one, so the order stays the order they joined
  private void remove(int group, int student) {
    int[] list = members[group];
    int index = 0;
    while (list[index] != student) {
      index++;
    }
    System.arraycopy(list, index + 1, list, index, sizes[group] - index - 1);
    sizes[group]--;
    Bits.clear(memberBits[group], student);
  }

  private double update(int first, int second) {
    refresh(first);
    refresh(second);
    total = sum();
    return total;
  }

  // the numbers MatchingCost.cost works out per group, for one group, added up in the same order
  private void refresh(int group) {
    int size = sizes[group];
    if (size == 0) {
      penalties[group] = 0;
      for (int trait = 0; trait < TRAITS; trait++) {
        traitMeans[trait][group] = 0;
        traitSpreads[trait][group] = 0;
      }
      levelMeans[group] = Double.NaN;
      return;
    }
    int[] list = members[group];
    penalties[group] = groupCost(list, size);
    for (int trait = 0; trait < TRAITS; trait++) {
      double sum = 0;
      for (int index = 0; index < size; index++) {
        sum += problem.member(list[index]).traits()[trait];
      }
      double mean = sum / size;
      double squares = 0;
      for (int index = 0; index < size; index++) {
        double difference = problem.member(list[index]).traits()[trait] - mean;
        squares += difference * difference;
      }
      traitMeans[trait][group] = mean;
      traitSpreads[trait][group] = Math.sqrt(squares / size);
    }
    double levelSum = 0;
    int levels = 0;
    for (int index = 0; index < size; index++) {
      Member member = problem.member(list[index]);
      if (member.hasLevel()) {
        levelSum += member.level();
        levels++;
      }
    }
    levelMeans[group] = levels == 0 ? Double.NaN : levelSum / levels;
  }

  // the same rules as MatchingCost.groupCost, from one pass over the members
  private double groupCost(int[] list, int size) {
    int lowAgreeableness = 0;
    int lowEmotionalStability = 0;
    int highExtraversion = 0;
    int highConscientiousness = 0;
    int lowConscientiousness = 0;
    int common = ~0;
    double maxStability = Double.NEGATIVE_INFINITY;
    double minStability = Double.POSITIVE_INFINITY;
    for (int index = 0; index < size; index++) {
      Member member = problem.member(list[index]);
      lowAgreeableness += member.has(LOW_AGREEABLENESS) ? 1 : 0;
      lowEmotionalStability += member.has(LOW_EMOTIONAL_STABILITY) ? 1 : 0;
      highExtraversion += member.has(HIGH_EXTRAVERSION) ? 1 : 0;
      highConscientiousness += member.has(HIGH_CONSCIENTIOUSNESS) ? 1 : 0;
      lowConscientiousness += member.has(LOW_CONSCIENTIOUSNESS) ? 1 : 0;
      common &= member.languages();
      double stability = member.traits()[EMOTIONAL_STABILITY];
      maxStability = Math.max(maxStability, stability);
      minStability = Math.min(minStability, stability);
    }
    double penalty = AGREEABLENESS_WEIGHT * square(Math.max(0, lowAgreeableness - 1));
    penalty += EMOTIONAL_STABILITY_WEIGHT * (square(Math.max(0, lowEmotionalStability - 1))
        + Math.max(0, maxStability - minStability - EMOTIONAL_STABILITY_MAX_RANGE));
    if (highConscientiousness > 0 && lowConscientiousness > 0) {
      penalty += CONSCIENTIOUSNESS_WEIGHT;
    }
    if (highExtraversion == 0 || highExtraversion >= 3) {
      penalty += EXTRAVERSION_WEIGHT;
    }
    double total = penalty;
    total += LANGUAGE_WEIGHT * (common != 0 ? 0 : 1);
    total += SIZE_WEIGHT * (size == problem.getOptimalSize() ? 0 : 1);
    return total;
  }

  // the group penalties plus the fairness terms, from the numbers kept per group
  private double sum() {
    double sum = 0;
    for (double penalty : penalties) {
      sum += penalty;
    }
    for (int trait = 0; trait < TRAITS; trait++) {
      sum += MatchingCost.FAIRNESS_WEIGHTS[trait]
          * (MatchingCost.variance(traitMeans[trait]) + MatchingCost.variance(traitSpreads[trait]));
    }
    return sum + MatchingCost.LEVEL_WEIGHT * levelVariance();
  }

  // the variance of the group levels, leaving out the groups without grades
  private double levelVariance() {
    double levelSum = 0;
    int levels = 0;
    for (double level : levelMeans) {
      if (!Double.isNaN(level)) {
        levelSum += level;
        levels++;
      }
    }
    if (levels == 0) {
      return 0;
    }
    double mean = levelSum / levels;
    double squares = 0;
    for (double level : levelMeans) {
      if (!Double.isNaN(level)) {
        squares += (level - mean) * (level - mean);
      }
    }
    return squares / levels;
  }

  private static double square(double value) {
    return value * value;
  }

}
