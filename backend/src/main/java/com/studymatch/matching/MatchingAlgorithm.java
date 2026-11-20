package com.studymatch.matching;

import java.util.Random;

// every algorithm gets the same budget of cost evaluations, so they can be compared fairly
public interface MatchingAlgorithm {

  // the best valid grouping found within the budget; same seed, same groups
  Grouping solve(MatchingProblem problem, long maxEvaluations, Random random);

}
