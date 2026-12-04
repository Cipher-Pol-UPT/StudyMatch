package com.studymatch.services;

import java.util.List;

import org.springframework.stereotype.Service;

import com.studymatch.enums.Sticker;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.StoreItem;
import com.studymatch.repositories.StoreItemRepository;

// the store's catalogue (#550), rows data.sql adds
@Service
public class StoreItemService {

  private final StoreItemRepository storeItemRepository;

  public StoreItemService(StoreItemRepository storeItemRepository) {
    this.storeItemRepository = storeItemRepository;
  }

  // what the daily store picks from
  public List<StoreItem> getActiveItems() {
    return storeItemRepository.findByActiveTrue();
  }

  public StoreItem getItem(Long itemId) {
    return storeItemRepository.findById(itemId).orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
  }

  // whether a sticker is paid: once an item sells it, only its buyers send it
  public boolean sells(Sticker sticker) {
    return storeItemRepository.sells(sticker);
  }

}
