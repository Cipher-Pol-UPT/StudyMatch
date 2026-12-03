package com.studymatch.matching;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.stream.IntStream;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class GroupGeneratorTest {

  private static final int CORES = 4;

  // 50 calculations per student squared at 400,000 a second: 20 students are 50 ms, never more than 100 ms
  private final GroupGenerator generator = new GroupGenerator(BeeColonyMatching::new,
      new GroupGenerator.Search(50, Duration.ofMillis(100), 400_000), CORES);

  // the same without the limit getting in the way
  private final GroupGenerator unlimited = new GroupGenerator(BeeColonyMatching::new,
      new GroupGenerator.Search(50, Duration.ofSeconds(30), 400_000), CORES);

  @Test
  @DisplayName("A mixed class: everyone placed once, every group within the sizes and no separated pair together")
  void mixedClassGivesValidGroups() {
    // Arrange - four tiers, fillers, students without a test, 5% of the pairs separated
    Random random = new Random(1);
    List<Candidate> candidates = mixedClass(random, "A");
    List<int[]> separations = randomSeparations(candidates.size(), random);

    // Act
    List<List<Integer>> groups = generator.generate(candidates, separations, 3, 4, 5, false, new Random(2));

    // Assert
    assertEquals(IntStream.range(0, candidates.size()).boxed().toList(),
        groups.stream().flatMap(List::stream).sorted().toList());
    for (List<Integer> group : groups) {
      assertTrue(group.size() >= 3 && group.size() <= 5);
      for (int[] pair : separations) {
        assertFalse(group.contains(pair[0]) && group.contains(pair[1]));
      }
    }
  }

  @Test
  @DisplayName("Groups from the same class have every member in one class")
  void sameClassGroups() {
    // Arrange
    Random random = new Random(3);
    List<Candidate> candidates = new ArrayList<>(mixedClass(random, "A"));
    candidates.addAll(mixedClass(random, "B"));

    // Act
    List<List<Integer>> groups = generator.generate(candidates, List.of(), 3, 4, 5, true, new Random(4));

    // Assert
    for (List<Integer> group : groups) {
      String classSection = candidates.get(group.getFirst()).classSection();
      assertTrue(group.stream().allMatch(student -> candidates.get(student).classSection().equals(classSection)));
    }
  }

  @Test
  @DisplayName("Separations that leave no valid grouping are reported")
  void impossibleSeparations() {
    // Arrange - groups of 2 and the first student separated from everyone
    List<Candidate> candidates = new ArrayList<>();
    for (int i = 0; i < 4; i++) {
      candidates.add(new Candidate(null, null, null, 1, "A"));
    }
    List<int[]> separations = List.of(new int[] { 0, 1 }, new int[] { 0, 2 }, new int[] { 0, 3 });

    // Act + Assert
    assertThrows(UnmetSeparationsException.class,
        () -> generator.generate(candidates, separations, 2, 2, 2, false, new Random(1)));
  }

  @Test
  @DisplayName("The same seed gives the same groups, whichever class finishes first")
  void sameSeedSameGroups() {
    // Arrange - two classes searched side by side
    Random random = new Random(7);
    List<Candidate> candidates = new ArrayList<>(mixedClass(random, "A"));
    candidates.addAll(mixedClass(random, "B"));

    // Act
    List<List<Integer>> first = unlimited.generate(candidates, List.of(), 3, 4, 5, true, new Random(8));
    List<List<Integer>> second = unlimited.generate(candidates, List.of(), 3, 4, 5, true, new Random(8));

    // Assert
    assertEquals(first, second);
  }

  @Test
  @DisplayName("The estimate has the groups generate forms, and a big class searches at most the limit")
  void estimateMatchesTheGeneratedGroups() {
    // Arrange - two classes kept apart, each sized on its own
    Random random = new Random(5);
    List<Candidate> candidates = new ArrayList<>(mixedClass(random, "A"));
    candidates.addAll(mixedClass(random, "B"));

    // Act
    GroupGenerator.Plan plan = generator.estimate(List.of(41, 41), 3, 4, 5);
    List<List<Integer>> groups = generator.generate(candidates, List.of(), 3, 4, 5, true, new Random(6));

    // Assert
    assertEquals(groups.size(), plan.groups());
    assertEquals(Duration.ofMillis(100), plan.search());
  }

  @Test
  @DisplayName("A class that makes one group has nothing to search, the other searches 50 x 12² calculations, 18 ms")
  void oneGroupHasNoSearch() {
    // Act
    GroupGenerator.Plan plan = generator.estimate(List.of(4, 12), 2, 4, 4);

    // Assert
    assertEquals(4, plan.groups());
    assertEquals(Duration.ofMillis(18), plan.search());
  }

  @Test
  @DisplayName("Twice the students, four times the search: 50 ms for 20, 200 ms for 40")
  void searchGrowsWithTheSquare() {
    // Act
    GroupGenerator.Plan twenty = unlimited.estimate(List.of(20), 3, 4, 5);
    GroupGenerator.Plan forty = unlimited.estimate(List.of(40), 3, 4, 5);

    // Assert
    assertEquals(Duration.ofMillis(50), twenty.search());
    assertEquals(Duration.ofMillis(200), forty.search());
  }

  @Test
  @DisplayName("Classes search side by side, 50 ms for four; with eight on four cores they wait their turn, 100 ms")
  void classesSearchSideBySide() {
    // Act
    GroupGenerator.Plan four = unlimited.estimate(List.of(20, 20, 20, 20), 3, 4, 5);
    GroupGenerator.Plan eight = unlimited.estimate(List.of(20, 20, 20, 20, 20, 20, 20, 20), 3, 4, 5);

    // Assert
    assertEquals(Duration.ofMillis(50), four.search());
    assertEquals(Duration.ofMillis(100), eight.search());
  }

  @Test
  @DisplayName("A class that can't be split estimates no groups and no search")
  void noSplitEstimatesNothing() {
    // Act
    GroupGenerator.Plan plan = generator.estimate(List.of(8, 2), 3, 4, 5);

    // Assert
    assertEquals(0, plan.groups());
    assertEquals(Duration.ZERO, plan.search());
  }

  // 41 students: tested ones in every tier, a few fillers and a few without a test
  private static List<Candidate> mixedClass(Random random, String classSection) {
    List<Candidate> candidates = new ArrayList<>();
    for (int i = 0; i < 41; i++) {
      Candidate.Traits traits = i % 10 == 0 ? null
          : new Candidate.Traits(random.nextDouble(), random.nextDouble(), random.nextDouble(), random.nextDouble(),
              random.nextDouble());
      Double attendance = i % 7 == 0 ? null : 30 + 70 * random.nextDouble();
      Double level = i % 5 == 0 ? null : 8 + 10 * random.nextDouble();
      candidates.add(new Candidate(traits, level, attendance, 1 | (random.nextBoolean() ? 2 : 0), classSection));
    }
    return candidates;
  }

  private static List<int[]> randomSeparations(int students, Random random) {
    List<int[]> separations = new ArrayList<>();
    for (int first = 0; first < students; first++) {
      for (int second = first + 1; second < students; second++) {
        if (random.nextDouble() < 0.05) {
          separations.add(new int[] { first, second });
        }
      }
    }
    return separations;
  }

}
