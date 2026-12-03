package com.studymatch.models;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import com.studymatch.enums.HomeCard;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.OrderColumn;
import jakarta.validation.constraints.NotNull;

// how one student wants their home (#543): the cards in their order and the ones they hid. made the first time they
// save it, without a row they get every card in HomeCard's order
@Entity
public class HomeLayout {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @OneToOne
  @JoinColumn(name = "user_number", unique = true)
  @NotNull
  private User user;

  @ElementCollection
  @CollectionTable(name = "home_layout_order", joinColumns = @JoinColumn(name = "home_layout_id"))
  @OrderColumn(name = "position")
  @Enumerated(EnumType.STRING)
  @Column(name = "card")
  private List<HomeCard> order = new ArrayList<>();

  // the hidden ones, so a card added later shows
  @ElementCollection
  @CollectionTable(name = "home_layout_hidden", joinColumns = @JoinColumn(name = "home_layout_id"))
  @Enumerated(EnumType.STRING)
  @Column(name = "card")
  private Set<HomeCard> hidden = EnumSet.noneOf(HomeCard.class);

  protected HomeLayout() {
  }

  public HomeLayout(User user) {
    this.user = user;
  }

  public Long getId() {
    return id;
  }

  public User getUser() {
    return user;
  }

  // every card: the saved order first, then the ones it doesn't have (added since) in HomeCard's order
  public List<HomeCard> getCards() {
    List<HomeCard> cards = new ArrayList<>(order);
    Arrays.stream(HomeCard.values()).filter(card -> !cards.contains(card)).forEach(cards::add);
    return cards;
  }

  public boolean isVisible(HomeCard card) {
    return !hidden.contains(card);
  }

  // the cards left out go at the end and show, like a card added later
  public void arrange(List<HomeCard> cards, Set<HomeCard> hiddenCards) {
    if (new HashSet<>(cards).size() != cards.size()) {
      throw new StudyMatchException(ErrorCode.HOME_CARD_REPEATED);
    }
    order.clear();
    order.addAll(cards);
    hidden.clear();
    hidden.addAll(hiddenCards);
  }

}
