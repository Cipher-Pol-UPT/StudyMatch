package com.studymatch.matching;

import java.util.Random;

// one change to a grouping that a search can try and take back: a swap or a move
sealed interface Step permits Step.Swap, Step.Move {

  // within the sizes and nobody ends up with someone they're separated from
  boolean allowed(MatchingProblem problem, TrackedCost tracked);

  // makes the change and returns the new cost
  double apply(TrackedCost tracked);

  // right after apply: puts the grouping back as it was
  default void undo(TrackedCost tracked) {
    tracked.undo();
  }

  // half swaps with someone random, half moves to a random group
  static Step random(MatchingProblem problem, TrackedCost tracked, Random random) {
    int student = random.nextInt(problem.size());
    if (random.nextBoolean()) {
      return new Swap(student, random.nextInt(problem.size()));
    }
    return new Move(student, tracked.groupOf(student), random.nextInt(problem.getGroupCount()));
  }

  // learning from another grouping: a pair that's together there but not here, the second brought into the first's
  // group with a swap; null when the pair picked is already together. Group numbers mean nothing across groupings,
  // so this copies who's together instead
  static Step learnPair(MatchingProblem problem, TrackedCost source, TrackedCost teacher, Random random) {
    int student = random.nextInt(problem.size());
    int together = teacher.groupOf(student);
    int mate = teacher.member(together, random.nextInt(teacher.size(together)));
    if (mate == student || source.groupOf(mate) == source.groupOf(student)) {
      return null;
    }
    int group = source.groupOf(student);
    int leaving = source.member(group, random.nextInt(source.size(group)));
    return leaving == student ? null : new Swap(mate, leaving);
  }

  // two students in different groups trade places; sizes don't change
  record Swap(int first, int second) implements Step {

    @Override
    public boolean allowed(MatchingProblem problem, TrackedCost tracked) {
      int firstGroup = tracked.groupOf(first);
      int secondGroup = tracked.groupOf(second);
      return firstGroup != secondGroup && tracked.canJoin(first, secondGroup, second)
          && tracked.canJoin(second, firstGroup, first);
    }

    @Override
    public double apply(TrackedCost tracked) {
      return tracked.swap(first, second);
    }

  }

  // one student goes to another group, if both groups stay within min-max
  record Move(int student, int from, int to) implements Step {

    @Override
    public boolean allowed(MatchingProblem problem, TrackedCost tracked) {
      return from != to && tracked.size(from) - 1 >= problem.getMinSize()
          && tracked.size(to) + 1 <= problem.getMaxSize() && tracked.canJoin(student, to, -1);
    }

    @Override
    public double apply(TrackedCost tracked) {
      return tracked.move(student, to);
    }

  }

}
