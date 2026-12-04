package com.studymatch.dtos;

import java.util.List;
import java.util.Map;
import java.util.Set;

import com.studymatch.enums.Language;
import com.studymatch.enums.StoreItemKind;
import com.studymatch.models.Student;

// developer marks one of the app's developers (#545), public like the name. wearing has the code of the store item
// worn of each kind (#550), only the kinds with one on
public record StudentProfileDTO(Long number, String name, boolean developer, Map<StoreItemKind, String> wearing,
    String banner, String pfp, String aboutMe, Set<String> skills, Set<String> interests, Set<Language> languages,
    List<TutorBadgeDTO> tutorBadges, List<AchievementBadgeDTO> achievements, PrivateProfileDTO privateProfile) {

  public static StudentProfileDTO from(Student student, List<TutorBadgeDTO> tutorBadges,
      List<AchievementBadgeDTO> achievements, PrivateProfileDTO privateProfile) {
    return new StudentProfileDTO(student.getNumber(), student.getName(), student.isDeveloper(), student.getWearing(),
        student.getBanner(), student.getPfp(), student.getAboutMe(), Set.copyOf(student.getSkills()),
        Set.copyOf(student.getInterests()), Set.copyOf(student.getLanguages()), tutorBadges, achievements,
        privateProfile);
  }

}
