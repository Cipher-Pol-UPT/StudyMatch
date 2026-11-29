package com.studymatch.scheduling;

import java.util.Arrays;
import java.util.BitSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.stream.IntStream;

// the exact search the solver is built on: it branches on start slots and picks the rooms on the side
final class BranchAndBound {

  static final int INF = PersonBound.INF;

  // a day's rooms are re-planned with at most this many nodes when a new course doesn't fit
  private static final int ROOM_PLAN_NODES = 2000;

  // thrown when the budget, the time share or the node cap runs out
  static final class Stop extends RuntimeException {

    Stop() {
      super(null, null, false, false);
    }

  }

  // what a room re-plan changed on one day, to undo it
  // a class, not a record: it's only ever undone, never compared, so arrays by reference are fine
  private static final class RoomChange {

    private final int[] items;
    private final int[] old;
    private final int[] blocks;

    RoomChange(int[] items, int[] old, int[] blocks) {
      this.items = items;
      this.old = old;
      this.blocks = blocks;
    }

    int[] items() {
      return items;
    }

    int[] old() {
      return old;
    }

    int[] blocks() {
      return blocks;
    }

  }

  private static final RoomChange SIMPLE = new RoomChange(null, null, null);

  private final TimetableProblem problem;
  private final TimetableBudget budget;
  private final Random random;
  private final PersonBound personBound;
  private final int n;
  private final int k;
  private final int days;
  private final int persons;
  private final boolean impossible;

  // the courses as numbers
  private final int[] length;
  private final int[][] people;
  // starts[c][d]: where the course may start on day d on its own
  private final int[][] starts;
  // the rooms that fit the course, smallest first
  private final int[][] rooms;
  // courses with the same people, length, starts and rooms are interchangeable
  private final int[] twinClass;
  // the eligibility classes the course counts towards (Hall's condition: a set of rooms can't hold more
  // courses at once than it has rooms)
  private final int[][] classes;
  private final int[] classSize;
  private final int[][] classCount;
  private final int[][] classFull;
  private final int[] load;
  private final int totalLoad;
  private final int rootBound;

  // the state
  private final int[][] busy;
  private final int[] remaining;
  private final int[] startOf;
  private final int[] roomOf;
  private final int[][] roomBusy;
  private final int[][] dayCourses;
  private final int[] dayCount;
  private int value;

  // the current search
  private int[] order = new int[0];
  // the people of its open courses, the only ones whose bound can change
  private int[] searchPeople = new int[0];
  private int open;
  private int depth;
  private final int[] twinPrev;
  private final int[] twinNext;
  private int best = INF;
  private int[] bestStarts;
  private int[] bestRooms;
  private long nodeCap = Long.MAX_VALUE;
  private double until = 1;
  private boolean randomTies;

  // scratch for the nodes: open slots per person, and the last bound worked out for each person
  private final int[][] free;
  private final int[][] cachedBusy;
  private final int[][] cachedFree;
  private final int[] cachedRemaining;
  private final int[] cachedExtra;
  private final int[] extra;
  // one row per depth of the search, so a node allocates nothing
  private final int[][] domains;
  private final int[][] pickDomains;
  private final long[][] candidateLists;
  private final int[][] wasLists;
  private final int[][] filledLists;

  BranchAndBound(TimetableProblem problem, TimetableBudget budget, Random random) {
    this.problem = problem;
    this.budget = budget;
    this.random = random;
    this.n = problem.courseCount();
    this.k = problem.slotsPerDay();
    this.days = problem.days();
    this.persons = problem.personCount();
    this.personBound = new PersonBound(days, k);

    length = new int[n];
    people = new int[n][];
    starts = new int[n][days];
    rooms = new int[n][];
    BitSet[] eligible = new BitSet[n];
    boolean none = false;
    for (int c = 0; c < n; c++) {
      length[c] = problem.course(c).length();
      people[c] = problem.peopleOf(c);
      eligible[c] = new BitSet();
      for (int r = 0; r < problem.roomCount(); r++) {
        if (problem.roomFits(c, r)) {
          eligible[c].set(r);
        }
      }
      rooms[c] = eligible[c].stream().boxed()
          .sorted((a, b) -> Integer.compare(problem.rooms().get(a).capacity(), problem.rooms().get(b).capacity()))
          .mapToInt(Integer::intValue).toArray();
      int any = 0;
      for (int d = 0; d < days; d++) {
        starts[c][d] = rooms[c].length == 0 ? 0 : problem.legalStarts(c, d);
        any |= starts[c][d];
      }
      none |= any == 0;
    }
    impossible = none;

    twinClass = new int[n];
    Map<List<Object>, Integer> twins = new HashMap<>();
    for (int c = 0; c < n; c++) {
      List<Object> key = List.of(Arrays.toString(people[c]), length[c], Arrays.toString(starts[c]),
          Arrays.toString(rooms[c]));
      twinClass[c] = twins.computeIfAbsent(key, x -> twins.size());
    }

    List<BitSet> sets = Arrays.stream(eligible).filter(b -> !b.isEmpty()).distinct().toList();
    classSize = sets.stream().mapToInt(BitSet::cardinality).toArray();
    classes = new int[n][];
    for (int c = 0; c < n; c++) {
      BitSet mine = eligible[c];
      classes[c] = IntStream.range(0, sets.size()).filter(j -> {
        BitSet outside = (BitSet) mine.clone();
        outside.andNot(sets.get(j));
        return outside.isEmpty();
      }).toArray();
    }
    classCount = new int[sets.size()][days * k];
    classFull = new int[sets.size()][days];

    load = new int[persons];
    for (int c = 0; c < n; c++) {
      for (int p : people[c]) {
        load[p] += length[c];
      }
    }
    totalLoad = Arrays.stream(load).sum();

    busy = new int[persons][days];
    remaining = new int[persons];
    startOf = new int[n];
    roomOf = new int[n];
    roomBusy = new int[problem.roomCount()][days];
    dayCourses = new int[days][n];
    dayCount = new int[days];
    twinPrev = new int[n];
    twinNext = new int[n];
    free = new int[persons][days];
    cachedBusy = new int[persons][days];
    cachedFree = new int[persons][days];
    cachedRemaining = new int[persons];
    cachedExtra = new int[persons];
    extra = new int[persons];
    int maxPeople = Arrays.stream(people).mapToInt(a -> a.length).max().orElse(0);
    int maxFilled = IntStream.range(0, n).map(c -> classes[c].length * length[c]).max().orElse(0);
    domains = new int[n + 1][days];
    pickDomains = new int[n + 1][days];
    candidateLists = new long[n + 1][days * k];
    wasLists = new int[n + 1][maxPeople];
    filledLists = new int[n + 1][maxFilled];
    Arrays.fill(cachedRemaining, -1);
    bestStarts = new int[n];
    bestRooms = new int[n];
    reset();

    // the root bound: every person on their own, with every slot their courses could take
    int root = -totalLoad;
    if (!impossible) {
      for (int c = 0; c < n; c++) {
        for (int d = 0; d < days; d++) {
          int reach = expand(starts[c][d], length[c]);
          for (int p : people[c]) {
            free[p][d] |= reach;
          }
        }
      }
      for (int p = 0; p < persons && root < INF; p++) {
        int e = personBound.extra(busy[p], free[p], load[p], -1, 0, 0);
        root = e >= INF ? INF : root + e;
      }
    }
    rootBound = impossible ? INF : root;
  }

  // true when some course can't go anywhere at all, before any search
  boolean impossible() {
    return impossible || rootBound >= INF;
  }

  int rootBound() {
    return rootBound;
  }

  int dayOf(int start) {
    return start / k;
  }

  int[] coursesOf(int person) {
    return IntStream.range(0, n)
        .filter(c -> Arrays.stream(people[c]).anyMatch(p -> p == person)).toArray();
  }

  int best() {
    return best;
  }

  boolean hasSolution() {
    return best < INF;
  }

  int[] bestStarts() {
    return bestStarts.clone();
  }

  int[] bestRooms() {
    return bestRooms.clone();
  }

  // everything unplaced, nobody busy
  void reset() {
    for (int p = 0; p < persons; p++) {
      Arrays.fill(busy[p], 0);
      remaining[p] = load[p];
    }
    for (int[] counts : classCount) {
      Arrays.fill(counts, 0);
    }
    for (int[] full : classFull) {
      Arrays.fill(full, 0);
    }
    for (int[] room : roomBusy) {
      Arrays.fill(room, 0);
    }
    Arrays.fill(startOf, -1);
    Arrays.fill(roomOf, -1);
    Arrays.fill(dayCount, 0);
    value = 0;
  }

  // puts a course in place outside the search, for the courses the LNS keeps
  void apply(int c, int start, int room) {
    int d = start / k;
    int b = ((1 << length[c]) - 1) << (start % k);
    for (int p : people[c]) {
      value += PersonBound.dayValue(busy[p][d] | b) - PersonBound.dayValue(busy[p][d]);
      busy[p][d] |= b;
      remaining[p] -= length[c];
    }
    countRooms(c, start, 1, null);
    roomBusy[room][d] |= b;
    roomOf[c] = room;
    startOf[c] = start;
    dayCourses[d][dayCount[d]++] = c;
  }

  // searches the open courses in `courses`; only timetables cheaper than `bound` count.
  // true when the search ran to the end, so nothing cheaper than the best found exists
  boolean search(int[] courses, int bound, long maxNodes, double untilShare, boolean ties) {
    order = courses.clone();
    open = 0;
    boolean[] seen = new boolean[persons];
    int[] list = new int[persons];
    int count = 0;
    for (int c : order) {
      if (startOf[c] < 0) {
        open++;
        for (int p : people[c]) {
          if (!seen[p]) {
            seen[p] = true;
            list[count++] = p;
          }
        }
      }
    }
    searchPeople = Arrays.copyOf(list, count);
    depth = 0;
    linkTwins(order);
    best = bound;
    bestStarts = new int[n];
    bestRooms = new int[n];
    foundNew = false;
    nodeCap = maxNodes == Long.MAX_VALUE ? Long.MAX_VALUE : budget.nodes() + maxNodes;
    until = untilShare;
    randomTies = ties;
    Arrays.fill(cachedRemaining, -1);
    try {
      node();
      return true;
    } catch (Stop stop) {
      return false;
    }
  }

  private boolean foundNew;

  // true when the last search found a timetable under its bound
  boolean foundNew() {
    return foundNew;
  }

  // identical courses must take increasing slots, so the same timetable isn't searched once per order
  private void linkTwins(int[] members) {
    Arrays.fill(twinPrev, -1);
    Arrays.fill(twinNext, -1);
    int[] last = new int[n];
    Arrays.fill(last, -1);
    int[] sorted = members.clone();
    Arrays.sort(sorted);
    for (int c : sorted) {
      int prev = last[twinClass[c]];
      if (prev >= 0) {
        twinPrev[c] = prev;
        twinNext[prev] = c;
      }
      last[twinClass[c]] = c;
    }
  }

  private void node() {
    long nodes = budget.spend();
    if ((nodes & 255) == 0 && budget.used() >= until || nodes > nodeCap) {
      throw new Stop();
    }
    if (open == 0) {
      int total = value - totalLoad;
      if (total < best) {
        best = total;
        System.arraycopy(startOf, 0, bestStarts, 0, n);
        System.arraycopy(roomOf, 0, bestRooms, 0, n);
        foundNew = true;
      }
      return;
    }

    // MRV with forward checking: the open course with the fewest starts left goes next
    for (int p : searchPeople) {
      Arrays.fill(free[p], 0);
    }
    int pick = -1;
    int pickSize = Integer.MAX_VALUE;
    int[] pickDomain = pickDomains[depth];
    int[] domain = domains[depth];
    for (int c : order) {
      if (startOf[c] >= 0) {
        continue;
      }
      int size = domain(c, domain);
      if (size == 0) {
        return;
      }
      for (int d = 0; d < days; d++) {
        int reach = expand(domain[d], length[c]);
        for (int p : people[c]) {
          free[p][d] |= reach;
        }
      }
      if (size < pickSize) {
        pick = c;
        pickSize = size;
        System.arraycopy(domain, 0, pickDomain, 0, days);
      }
    }

    // the bound: what's placed, plus the least each person can still add
    long lb = value - totalLoad;
    for (int p : searchPeople) {
      extra[p] = 0;
      if (remaining[p] == 0) {
        continue;
      }
      int e = cachedExtra(p);
      if (e >= INF) {
        return;
      }
      extra[p] = e;
      lb += e;
      if (lb >= best) {
        return;
      }
    }

    // every start of the pick with its own bound, best first
    int c = pick;
    int[] mine = people[c];
    long base = lb;
    for (int p : mine) {
      base -= extra[p];
    }
    int mask = (1 << length[c]) - 1;
    long[] candidates = candidateLists[depth];
    int count = 0;
    for (int d = 0; d < days; d++) {
      for (int dom = pickDomain[d]; dom != 0; dom &= dom - 1) {
        int s = Integer.numberOfTrailingZeros(dom);
        int b = mask << s;
        long v = base;
        for (int p : mine) {
          int was = busy[p][d];
          int now = was | b;
          v += PersonBound.dayValue(now) - PersonBound.dayValue(was);
          int left = remaining[p] - length[c];
          if (left > 0 && v < best) {
            v += personBound.extra(busy[p], free[p], left, d, now, free[p][d] & ~now);
          }
          if (v >= best) {
            break;
          }
        }
        if (v >= best) {
          continue;
        }
        int g = d * k + s;
        int tie = randomTies ? random.nextInt(1 << 20) : g;
        candidates[count++] = v << 32 | (long) tie << 10 | g;
      }
    }
    Arrays.sort(candidates, 0, count);

    open--;
    depth++;
    try {
      for (int i = 0; i < count; i++) {
        if (candidates[i] >> 32 >= best) {
          break;
        }
        int g = (int) (candidates[i] & 1023);
        place(c, g);
        if (best <= rootBound) {
          break;
        }
      }
    } finally {
      depth--;
      open++;
    }
  }

  // places course c at slot g, searches below it and takes it back
  private void place(int c, int g) {
    int d = g / k;
    int b = ((1 << length[c]) - 1) << (g % k);
    RoomChange change = placeRoom(c, d, b);
    if (change == null) {
      return;
    }
    int[] mine = people[c];
    int[] was = wasLists[depth];
    int gained = 0;
    for (int i = 0; i < mine.length; i++) {
      int p = mine[i];
      was[i] = busy[p][d];
      gained += PersonBound.dayValue(was[i] | b) - PersonBound.dayValue(was[i]);
      busy[p][d] = was[i] | b;
      remaining[p] -= length[c];
    }
    int[] filled = countRooms(c, g, 1, filledLists[depth]);
    value += gained;
    startOf[c] = g;
    dayCourses[d][dayCount[d]++] = c;
    try {
      node();
    } finally {
      dayCount[d]--;
      unplaceRoom(c, d, b, change);
      startOf[c] = -1;
      value -= gained;
      for (int i = 0; i < mine.length; i++) {
        busy[mine[i]][d] = was[i];
        remaining[mine[i]] += length[c];
      }
      countRooms(c, g, -1, filled);
    }
  }

  // the starts left for course c, per day; returns how many
  private int domain(int c, int[] out) {
    int size = 0;
    int prevStart = -1;
    for (int a = twinPrev[c]; a >= 0; a = twinPrev[a]) {
      if (startOf[a] >= 0) {
        prevStart = startOf[a];
        break;
      }
    }
    int nextStart = Integer.MAX_VALUE;
    for (int a = twinNext[c]; a >= 0; a = twinNext[a]) {
      if (startOf[a] >= 0) {
        nextStart = startOf[a];
        break;
      }
    }
    int len = length[c];
    for (int d = 0; d < days; d++) {
      int blocked = 0;
      for (int p : people[c]) {
        blocked |= busy[p][d];
      }
      for (int j : classes[c]) {
        blocked |= classFull[j][d];
      }
      // a start is blocked when any slot of its block is
      int reach = blocked;
      for (int i = 1; i < len; i++) {
        reach |= blocked >>> i;
      }
      int dom = starts[c][d] & ~reach;
      if (prevStart >= 0) {
        dom &= only(d, prevStart + 1, Integer.MAX_VALUE);
      }
      if (nextStart != Integer.MAX_VALUE) {
        dom &= only(d, 0, nextStart);
      }
      out[d] = dom;
      size += Integer.bitCount(dom);
    }
    return size;
  }

  // the slots of day d whose global index is in [from, to)
  private int only(int d, int from, int to) {
    int first = d * k;
    int low = Math.max(0, from - first);
    long high = Math.min((long) k, (long) to - first);
    if (high <= low) {
      return 0;
    }
    int upTo = high >= Integer.SIZE - 1 ? -1 : (1 << high) - 1;
    return upTo & ~((1 << low) - 1);
  }

  // every slot a course of this length could cover, starting somewhere in `startMask`
  private static int expand(int startMask, int len) {
    int reach = startMask;
    for (int i = 1; i < len; i++) {
      reach |= startMask << i;
    }
    return reach;
  }

  // the person's bound, reused when nothing about them changed since the last node
  private int cachedExtra(int p) {
    if (cachedRemaining[p] == remaining[p] && Arrays.equals(cachedBusy[p], busy[p])
        && Arrays.equals(cachedFree[p], free[p])) {
      return cachedExtra[p];
    }
    int e = personBound.extra(busy[p], free[p], remaining[p], -1, 0, 0);
    System.arraycopy(busy[p], 0, cachedBusy[p], 0, days);
    System.arraycopy(free[p], 0, cachedFree[p], 0, days);
    cachedRemaining[p] = remaining[p];
    cachedExtra[p] = e;
    return e;
  }

  // adds (or takes back) the course to the room counts; `filled` records which slots it made full
  private int[] countRooms(int c, int g, int step, int[] filled) {
    int d = g / k;
    int s = g % k;
    int f = 0;
    for (int j : classes[c]) {
      for (int x = g; x < g + length[c]; x++) {
        classCount[j][x] += step;
        if (step > 0 && classCount[j][x] == classSize[j]) {
          classFull[j][d] |= 1 << (s + x - g);
          if (filled != null) {
            filled[f++] = j * (days * k) + x;
          }
        }
      }
    }
    if (step < 0 && filled != null) {
      for (int e : filled) {
        if (e < 0) {
          break;
        }
        int j = e / (days * k);
        int x = e % (days * k);
        classFull[j][x / k] &= ~(1 << (x % k));
      }
    }
    if (step > 0 && filled != null && f < filled.length) {
      filled[f] = -1;
    }
    return filled;
  }

  // a room for course c on day d; if none is free, re-plans that day's rooms. null when there's no plan
  private RoomChange placeRoom(int c, int d, int b) {
    for (int r : rooms[c]) {
      if ((roomBusy[r][d] & b) == 0) {
        roomBusy[r][d] |= b;
        roomOf[c] = r;
        return SIMPLE;
      }
    }
    int count = dayCount[d] + 1;
    Integer[] items = new Integer[count];
    for (int i = 0; i < dayCount[d]; i++) {
      items[i] = dayCourses[d][i];
    }
    items[count - 1] = c;
    Arrays.sort(items, (x, y) -> rooms[x].length != rooms[y].length
        ? Integer.compare(rooms[x].length, rooms[y].length) : Integer.compare(length[y], length[x]));
    int[] list = new int[count];
    int[] blocks = new int[count];
    for (int i = 0; i < count; i++) {
      list[i] = items[i];
      blocks[i] = list[i] == c ? b : ((1 << length[list[i]]) - 1) << (startOf[list[i]] % k);
    }
    int[] used = new int[problem.roomCount()];
    int[] choice = new int[count];
    int[] nodes = {ROOM_PLAN_NODES};
    if (!planRooms(list, blocks, used, choice, 0, nodes)) {
      return null;
    }
    int[] old = new int[count];
    for (int i = 0; i < count; i++) {
      old[i] = roomOf[list[i]];
      if (old[i] >= 0) {
        roomBusy[old[i]][d] ^= blocks[i];
      }
    }
    for (int i = 0; i < count; i++) {
      roomOf[list[i]] = choice[i];
      roomBusy[choice[i]][d] |= blocks[i];
    }
    return new RoomChange(list, old, blocks);
  }

  private boolean planRooms(int[] list, int[] blocks, int[] used, int[] choice, int i, int[] nodes) {
    if (i == list.length) {
      return true;
    }
    if (--nodes[0] < 0) {
      return false;
    }
    for (int r : rooms[list[i]]) {
      if ((used[r] & blocks[i]) == 0) {
        used[r] |= blocks[i];
        choice[i] = r;
        if (planRooms(list, blocks, used, choice, i + 1, nodes)) {
          return true;
        }
        used[r] ^= blocks[i];
      }
    }
    return false;
  }

  private void unplaceRoom(int c, int d, int b, RoomChange change) {
    if (change == SIMPLE) {
      roomBusy[roomOf[c]][d] ^= b;
      roomOf[c] = -1;
      return;
    }
    int[] list = change.items();
    for (int i = 0; i < list.length; i++) {
      roomBusy[roomOf[list[i]]][d] ^= change.blocks()[i];
    }
    for (int i = 0; i < list.length; i++) {
      roomOf[list[i]] = change.old()[i];
      if (change.old()[i] >= 0) {
        roomBusy[change.old()[i]][d] |= change.blocks()[i];
      }
    }
  }

}
