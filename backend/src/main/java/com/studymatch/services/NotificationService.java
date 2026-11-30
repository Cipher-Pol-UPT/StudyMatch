package com.studymatch.services;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.NotificationDTO;
import com.studymatch.dtos.PageDTO;
import com.studymatch.enums.NotificationTarget;
import com.studymatch.enums.NotificationType;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.Notification;
import com.studymatch.models.User;
import com.studymatch.repositories.NotificationRepository;

// the other services call notify when their use case says the System notifies someone, so this one depends only on
// the preferences, which depend on nothing
@Service
public class NotificationService {

  private static final int NOTIFICATIONS_PER_PAGE = 20;

  private final NotificationRepository notificationRepository;
  private final UserPreferencesService userPreferencesService;

  public NotificationService(NotificationRepository notificationRepository,
      UserPreferencesService userPreferencesService) {
    this.notificationRepository = notificationRepository;
    this.userPreferencesService = userPreferencesService;
  }

  // in the caller's transaction, so a use case that fails leaves no notification behind
  @Transactional
  public void notify(User recipient, NotificationType type, NotificationTarget target, Long targetId,
      Map<String, Object> params) {
    if (turnedOff(List.of(recipient), type).isEmpty()) {
      notifyAnyway(recipient, type, target, targetId, params);
    }
  }

  // not to the ones who turned its category off (#458). a skipped one isn't kept to send when it's turned back on
  @Transactional
  public void notifyAll(Collection<? extends User> recipients, NotificationType type, NotificationTarget target,
      Long targetId, Map<String, Object> params) {
    Set<Long> off = turnedOff(recipients, type);
    notificationRepository.saveAll(recipients.stream()
        .filter(recipient -> !off.contains(recipient.getNumber()))
        .map(recipient -> new Notification(recipient, type, target, targetId, params))
        .toList());
  }

  // whatever their preferences say, for when it answers something they asked for (#458)
  @Transactional
  public void notifyAnyway(User recipient, NotificationType type, NotificationTarget target, Long targetId,
      Map<String, Object> params) {
    notificationRepository.save(new Notification(recipient, type, target, targetId, params));
  }

  // the numbers of the ones among them who turned this type's category off, none for a type that has no category
  private Set<Long> turnedOff(Collection<? extends User> recipients, NotificationType type) {
    return type.getCategory() == null ? Set.of()
        : userPreferencesService.getNumbersWithOff(recipients, type.getCategory());
  }

  // a new message in a chat: counted into its unread notification, or a new one if it has none (GR11).
  // the caller locks the chat, or two messages at once could both make one
  @Transactional
  public void countChatMessage(User recipient, Long chatId, String chatName, boolean mentioned) {
    notificationRepository.findByRecipientNumberAndTypeAndTargetIdAndReadFalse(recipient.getNumber(),
        NotificationType.CHAT_MESSAGES, chatId)
        .ifPresentOrElse(notification -> notification.countChatMessage(chatName, mentioned),
            () -> notificationRepository.save(Notification.forChatMessage(recipient, chatId, chatName, mentioned)));
  }

  // they opened the chat, its notification goes read with it
  @Transactional
  public void markChatRead(User user, Long chatId) {
    notificationRepository.markAsRead(user.getNumber(), NotificationType.CHAT_MESSAGES, chatId);
  }

  // newest first, the id breaks a tie between two made in the same instant
  @Transactional(readOnly = true)
  public PageDTO<NotificationDTO> listNotifications(User user, int page) {
    PageRequest pageRequest = PageRequest.of(Math.max(page, 0), NOTIFICATIONS_PER_PAGE,
        Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
    return PageDTO.from(notificationRepository.findByRecipientNumber(user.getNumber(), pageRequest),
        NotificationDTO::from);
  }

  public long countUnread(User user) {
    return notificationRepository.countByRecipientNumberAndReadFalse(user.getNumber());
  }

  // someone else's notification is NOT_FOUND, the same as one that doesn't exist
  @Transactional
  public void markAsRead(Long notificationId, User user) {
    Notification notification = notificationRepository.findByIdAndRecipientNumber(notificationId, user.getNumber())
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
    notification.markAsRead();
    notificationRepository.save(notification);
  }

  @Transactional
  public void markAllAsRead(User user) {
    notificationRepository.markAllAsRead(user.getNumber());
  }

}
