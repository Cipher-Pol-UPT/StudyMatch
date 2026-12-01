package com.studymatch.dtos;

import java.util.List;

import com.studymatch.enums.GroupStatus;
import com.studymatch.enums.Language;

// one group of an assignment; sharedLanguages empty means the group has no language in common (GR4), the page marks it
public record GroupDTO(Long id, int number, GroupStatus status, int size, List<Language> sharedLanguages,
    List<Member> members, Summary summary) {

  // why the group looks the way it does, from what generate groups uses and only for the group as a whole: the
  // lowest and highest level (average grade, 0 to 20) and attendance (%) of the members who have one, and how many
  // members have each personality flag the matching weighs, ranked against the edition's tested students
  public record Summary(Range level, Range attendance, int lowAgreeableness, int lowEmotionalStability,
      int lowConscientiousness, int highConscientiousness, int extraverts) {
  }

  // null in the summary when no member has the number
  public record Range(double lowest, double highest) {
  }

  // attendanceApplicable is false with an active statute, whose type is never sent (GR7); blocked members stay (GR5)
  public record Member(Long number, String name, String classSection, boolean attendanceApplicable,
      boolean blocked) {
  }

}
