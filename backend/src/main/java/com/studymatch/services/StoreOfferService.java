package com.studymatch.services;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.models.StoreItem;
import com.studymatch.models.StoreOffer;
import com.studymatch.repositories.StoreOfferRepository;

// the daily store (#550): the same items for everyone all day, picked at random from the whole catalogue the first
// time someone opens it that day. Days start at midnight in Lisbon, like the missions'
@Service
public class StoreOfferService {

  public static final int ITEMS_PER_DAY = 8;

  private final StoreOfferRepository storeOfferRepository;
  private final StoreItemService storeItemService;
  private final Clock clock;
  private final Random random = new SecureRandom();

  public StoreOfferService(StoreOfferRepository storeOfferRepository, StoreItemService storeItemService,
      Clock missionClock) {
    this.storeOfferRepository = storeOfferRepository;
    this.storeItemService = storeItemService;
    this.clock = missionClock;
  }

  // cheapest first. the first two at once on a new day wait for each other, and the second gets the first one's items
  @Transactional
  public List<StoreItem> getToday() {
    LocalDate today = LocalDate.now(clock);
    List<StoreOffer> offers = storeOfferRepository.findByDay(today);
    if (offers.isEmpty()) {
      storeOfferRepository.lock("store:" + today);
      offers = storeOfferRepository.findByDay(today);
    }
    if (offers.isEmpty()) {
      List<StoreItem> catalogue = new ArrayList<>(storeItemService.getActiveItems());
      Collections.shuffle(catalogue, random);
      storeOfferRepository.saveAll(catalogue.stream().limit(ITEMS_PER_DAY)
          .map(item -> new StoreOffer(today, item)).toList());
      offers = storeOfferRepository.findByDay(today);
    }
    return offers.stream().map(StoreOffer::getItem).toList();
  }

  @Transactional
  public boolean isInToday(StoreItem item) {
    return getToday().stream().anyMatch(offer -> offer.getId().equals(item.getId()));
  }

  // the next midnight in Lisbon
  public Instant getChangesAt() {
    return LocalDate.now(clock).plusDays(1).atStartOfDay(clock.getZone()).toInstant();
  }

}
