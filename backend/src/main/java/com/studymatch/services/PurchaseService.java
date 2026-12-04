package com.studymatch.services;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.OwnedItemDTO;
import com.studymatch.dtos.PurchaseDTO;
import com.studymatch.dtos.StoreDTO;
import com.studymatch.dtos.StoreItemDTO;
import com.studymatch.enums.Sticker;
import com.studymatch.enums.StoreItemKind;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.Purchase;
import com.studymatch.models.StoreItem;
import com.studymatch.models.Student;
import com.studymatch.models.User;
import com.studymatch.repositories.PurchaseRepository;

// buying from the store and wearing what you bought (#550). Coins go through the ledger (#549), tied to the
// purchase's id, and what a student wears is kept on the student, so profiles and chats show it without the store
@Service
public class PurchaseService {

  private final PurchaseRepository purchaseRepository;
  private final StoreOfferService storeOfferService;
  private final StoreItemService storeItemService;
  private final CoinTransactionService coinTransactionService;
  private final StudentService studentService;
  private final Clock clock;

  public PurchaseService(PurchaseRepository purchaseRepository, StoreOfferService storeOfferService,
      StoreItemService storeItemService, CoinTransactionService coinTransactionService, StudentService studentService,
      Clock missionClock) {
    this.purchaseRepository = purchaseRepository;
    this.storeOfferService = storeOfferService;
    this.storeItemService = storeItemService;
    this.coinTransactionService = coinTransactionService;
    this.studentService = studentService;
    this.clock = missionClock;
  }

  // today's store, with what the student already has marked
  @Transactional
  public StoreDTO getStore(Long studentNumber) {
    Set<Long> owned = purchaseRepository.findByStudentNumber(studentNumber).stream()
        .map(purchase -> purchase.getItem().getId())
        .collect(Collectors.toSet());
    LocalDate today = storeOfferService.today();
    List<StoreItemDTO> items = storeOfferService.getItems(today).stream()
        .map(item -> StoreItemDTO.from(item, owned.contains(item.getId())))
        .toList();
    return new StoreDTO(items, storeOfferService.getChangesAt(today));
  }

  // only from today's store, only once, and only with the coins for it. The student is locked first, so two
  // purchases at once go one after the other: the second sees the first's coins gone, or the item already theirs
  @Transactional
  public PurchaseDTO buy(Student student, Long itemId) {
    StoreItem item = storeItemService.getItem(itemId);
    if (!storeOfferService.isIn(storeOfferService.today(), item)) {
      throw new StudyMatchException(ErrorCode.ITEM_NOT_IN_STORE, Map.of("item", itemId));
    }
    studentService.lockForCoinUpdate(student.getNumber());
    if (purchaseRepository.existsByStudentNumberAndItemId(student.getNumber(), itemId)) {
      throw new StudyMatchException(ErrorCode.ITEM_ALREADY_OWNED, Map.of("item", itemId));
    }
    long balance = coinTransactionService.balance(student.getNumber());
    if (balance < item.getPrice()) {
      throw notEnoughCoins(balance, item.getPrice());
    }
    Purchase purchase = purchaseRepository.saveAndFlush(new Purchase(student, item, clock.instant()));
    // the ledger checks the balance again under the same lock, so this only happens if something else went wrong
    if (!coinTransactionService.spendForPurchase(student.getNumber(), purchase.getId(), purchase.getPrice())) {
      throw notEnoughCoins(coinTransactionService.balance(student.getNumber()), purchase.getPrice());
    }
    return new PurchaseDTO(OwnedItemDTO.from(purchase, false), coinTransactionService.balance(student.getNumber()));
  }

  // everything the student bought, newest first, with what they wear marked
  @Transactional(readOnly = true)
  public List<OwnedItemDTO> listOwned(Student student) {
    Map<StoreItemKind, String> wearing = student.getWearing();
    return purchaseRepository.findByStudentNumber(student.getNumber()).stream()
        .map(purchase -> OwnedItemDTO.from(purchase, isWorn(wearing, purchase.getItem())))
        .toList();
  }

  // in place of the one of its kind; a sticker item is ITEM_NOT_WEARABLE
  @Transactional
  public Map<StoreItemKind, String> wear(Long studentNumber, Long itemId) {
    return studentService.wear(studentNumber, getOwned(studentNumber, itemId).getItem());
  }

  // nothing happens if it isn't worn
  @Transactional
  public Map<StoreItemKind, String> takeOff(Long studentNumber, Long itemId) {
    return studentService.takeOff(studentNumber, getOwned(studentNumber, itemId).getItem());
  }

  // a free sticker, or one of a sticker item the sender bought. Only students buy, so a paid one is never a teacher's
  @Transactional(readOnly = true)
  public boolean canSend(User sender, Sticker sticker) {
    return !storeItemService.sells(sticker)
        || sender instanceof Student && purchaseRepository.ownsSticker(sender.getNumber(), sticker);
  }

  private static StudyMatchException notEnoughCoins(long balance, int price) {
    return new StudyMatchException(ErrorCode.NOT_ENOUGH_COINS, Map.of("balance", balance, "price", price));
  }

  private Purchase getOwned(Long studentNumber, Long itemId) {
    return purchaseRepository.findByStudentNumberAndItemId(studentNumber, itemId)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.ITEM_NOT_OWNED, Map.of("item", itemId)));
  }

  private static boolean isWorn(Map<StoreItemKind, String> wearing, StoreItem item) {
    return item.getCode().equals(wearing.get(item.getKind()));
  }

}
