package com.studymatch.services;

import java.util.Collection;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.CategoryPreferenceDTO;
import com.studymatch.dtos.PreferencesDTO;
import com.studymatch.enums.NotificationCategory;
import com.studymatch.enums.NotificationLevel;
import com.studymatch.enums.Role;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.User;
import com.studymatch.models.UserPreferences;
import com.studymatch.repositories.UserPreferencesRepository;
import com.studymatch.repositories.UserPreferencesRepository.ChatLevel;

// what each user wants to be notified of (#458). no row means the defaults: everything on, chats on ALL
@Service
public class UserPreferencesService {

  private final UserPreferencesRepository userPreferencesRepository;

  public UserPreferencesService(UserPreferencesRepository userPreferencesRepository) {
    this.userPreferencesRepository = userPreferencesRepository;
  }

  @Transactional(readOnly = true)
  public PreferencesDTO getPreferences(User user) {
    UserPreferences preferences = userPreferencesRepository.findByUserNumber(user.getNumber())
        .orElseGet(() -> new UserPreferences(user));
    return new PreferencesDTO(NotificationCategory.of(user.getRole()).stream()
        .map(category -> new CategoryPreferenceDTO(category, preferences.isOn(category)))
        .toList(),
        preferences.getChatLevel(),
        user.getRole() == Role.STUDENT ? preferences.isStudyRoomSuggestions() : null);
  }

  @Transactional
  public void setCategory(User user, NotificationCategory category, boolean on) {
    if (!category.isFor(user.getRole())) {
      throw new StudyMatchException(ErrorCode.PREFERENCE_NOT_FOR_ROLE);
    }
    lock(user).setOn(category, on);
  }

  @Transactional
  public void setChatLevel(User user, NotificationLevel level) {
    lock(user).setChatLevel(level);
  }

  @Transactional
  public void setStudyRoomSuggestions(User user, boolean on) {
    if (user.getRole() != Role.STUDENT) {
      throw new StudyMatchException(ErrorCode.PREFERENCE_NOT_FOR_ROLE);
    }
    lock(user).setStudyRoomSuggestions(on);
  }

  // the numbers of the ones among them who turned it off, one query for everyone a notification goes to
  @Transactional(readOnly = true)
  public Set<Long> getNumbersWithOff(Collection<? extends User> users, NotificationCategory category) {
    if (users.isEmpty()) {
      return Set.of();
    }
    return userPreferencesRepository.findNumbersWithOff(category, numbersOf(users));
  }

  // everyone's chat level by number, the ones without a row aren't in it and are on ALL
  @Transactional(readOnly = true)
  public Map<Long, NotificationLevel> getChatLevels(Collection<? extends User> users) {
    if (users.isEmpty()) {
      return Map.of();
    }
    return userPreferencesRepository.findChatLevels(numbersOf(users)).stream()
        .collect(Collectors.toMap(ChatLevel::getNumber, ChatLevel::getLevel));
  }

  @Transactional(readOnly = true)
  public NotificationLevel getChatLevel(User user) {
    return getChatLevels(Set.of(user)).getOrDefault(user.getNumber(), NotificationLevel.ALL);
  }

  @Transactional(readOnly = true)
  public boolean wantsStudyRoomSuggestions(User user) {
    return userPreferencesRepository.findStudyRoomSuggestions(user.getNumber()).orElse(true);
  }

  // made with the defaults first if it isn't there, then locked, so two changes at once don't lose one.
  // it's managed, the change saves with the transaction
  private UserPreferences lock(User user) {
    userPreferencesRepository.createIfMissing(user.getNumber());
    return userPreferencesRepository.lockByUserNumber(user.getNumber())
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
  }

  private static Set<Long> numbersOf(Collection<? extends User> users) {
    return users.stream().map(User::getNumber).collect(Collectors.toSet());
  }

}
