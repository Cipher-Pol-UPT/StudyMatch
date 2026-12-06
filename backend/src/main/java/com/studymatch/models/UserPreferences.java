package com.studymatch.models;

import java.util.EnumSet;
import java.util.Set;

import com.studymatch.enums.NotificationCategory;
import com.studymatch.enums.NotificationLevel;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.validation.constraints.NotNull;

// one user's notification preferences (#458), created the first time they change one. without a row everything's
// on and chats are on ALL, so new and existing users start the same
@Entity
public class UserPreferences {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @OneToOne
  @JoinColumn(name = "user_number", unique = true)
  @NotNull
  private User user;

  // the ones that are off, so a category added later starts on
  @ElementCollection
  @CollectionTable(name = "user_preferences_off", joinColumns = @JoinColumn(name = "user_preferences_id"))
  @Enumerated(EnumType.STRING)
  private Set<NotificationCategory> offCategories = EnumSet.noneOf(NotificationCategory.class);

  // a chat without a level of its own notifies at this one (GR11)
  @Enumerated(EnumType.STRING)
  @NotNull
  private NotificationLevel chatLevel = NotificationLevel.ALL;

  private boolean studyRoomSuggestions = true;

  protected UserPreferences() {
  }

  public UserPreferences(User user) {
    this.user = user;
  }

  public Long getId() {
    return id;
  }

  public User getUser() {
    return user;
  }

  public boolean isOn(NotificationCategory category) {
    return !offCategories.contains(category);
  }

  public void setOn(NotificationCategory category, boolean on) {
    if (on) {
      offCategories.remove(category);
    } else {
      offCategories.add(category);
    }
  }

  public NotificationLevel getChatLevel() {
    return chatLevel;
  }

  public void setChatLevel(NotificationLevel chatLevel) {
    this.chatLevel = chatLevel;
  }

  public boolean isStudyRoomSuggestions() {
    return studyRoomSuggestions;
  }

  public void setStudyRoomSuggestions(boolean studyRoomSuggestions) {
    this.studyRoomSuggestions = studyRoomSuggestions;
  }

}
