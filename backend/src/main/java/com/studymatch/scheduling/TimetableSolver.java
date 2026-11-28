package com.studymatch.scheduling;

import java.util.Optional;
import java.util.Random;

// every solver searches within the same budget, so they can be compared fairly
public interface TimetableSolver {

  // a valid timetable, or empty when none was found in the budget (that doesn't prove there's none);
  // with a node budget, same seed, same timetable
  Optional<Timetable> solve(TimetableProblem problem, TimetableBudget budget, Random random);

}
