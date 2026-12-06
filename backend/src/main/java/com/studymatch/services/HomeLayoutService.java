package com.studymatch.services;

import java.util.EnumSet;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.HomeCardDTO;
import com.studymatch.dtos.HomeLayoutDTO;
import com.studymatch.enums.HomeCard;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.HomeLayout;
import com.studymatch.models.User;
import com.studymatch.repositories.HomeLayoutRepository;

// which cards a student's home shows and in what order (#543). no row means every card in HomeCard's order
@Service
public class HomeLayoutService {

  private final HomeLayoutRepository homeLayoutRepository;

  public HomeLayoutService(HomeLayoutRepository homeLayoutRepository) {
    this.homeLayoutRepository = homeLayoutRepository;
  }

  @Transactional(readOnly = true)
  public HomeLayoutDTO getLayout(User user) {
    HomeLayout layout = homeLayoutRepository.findByUserNumber(user.getNumber())
        .orElseGet(() -> new HomeLayout(user));
    return toDTO(layout);
  }

  // the whole layout at once, the last save wins. it's managed, the change saves with the transaction
  @Transactional
  public void saveLayout(User user, HomeLayoutDTO request) {
    homeLayoutRepository.createIfMissing(user.getNumber());
    HomeLayout layout = homeLayoutRepository.lockByUserNumber(user.getNumber())
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
    Set<HomeCard> hidden = EnumSet.noneOf(HomeCard.class);
    request.cards().stream().filter(card -> !card.visible()).map(HomeCardDTO::card).forEach(hidden::add);
    layout.arrange(request.cards().stream().map(HomeCardDTO::card).toList(), hidden);
  }

  private static HomeLayoutDTO toDTO(HomeLayout layout) {
    return new HomeLayoutDTO(layout.getCards().stream()
        .map(card -> new HomeCardDTO(card, layout.isVisible(card)))
        .toList());
  }

}
