package com.studymatch.repositories;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import com.studymatch.enums.NotificationCategory;
import com.studymatch.enums.NotificationLevel;
import com.studymatch.models.UserPreferences;

import jakarta.persistence.LockModeType;

public interface UserPreferencesRepository extends JpaRepository<UserPreferences, Long> {

  Optional<UserPreferences> findByUserNumber(Long number);

  // the row with the defaults if there's none yet, so two first changes at once don't both insert it
  @Modifying
  @Query(nativeQuery = true, value = """
      insert into user_preferences (user_number, chat_level, study_room_suggestions)
      values (:number, 'ALL', true)
      on conflict (user_number) do nothing""")
  void createIfMissing(Long number);

  // the row to change, one change at a time
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select p from UserPreferences p where p.user.number = :number")
  Optional<UserPreferences> lockByUserNumber(Long number);

  // the ones among these who turned that category off
  @Query("select p.user.number from UserPreferences p join p.offCategories c "
      + "where c = :category and p.user.number in :numbers")
  Set<Long> findNumbersWithOff(NotificationCategory category, Collection<Long> numbers);

  interface ChatLevel {
    Long getNumber();

    NotificationLevel getLevel();
  }

  // their chat levels without loading the users, the ones without a row are on ALL
  @Query("select p.user.number as number, p.chatLevel as level from UserPreferences p "
      + "where p.user.number in :numbers")
  List<ChatLevel> findChatLevels(Collection<Long> numbers);

  @Query("select p.studyRoomSuggestions from UserPreferences p where p.user.number = :number")
  Optional<Boolean> findStudyRoomSuggestions(Long number);

}
