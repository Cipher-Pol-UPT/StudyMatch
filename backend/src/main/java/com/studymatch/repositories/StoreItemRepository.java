package com.studymatch.repositories;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.studymatch.enums.Sticker;
import com.studymatch.models.StoreItem;

public interface StoreItemRepository extends JpaRepository<StoreItem, Long> {

  List<StoreItem> findByActiveTrue();

  // a sticker is paid once any item sells it, even one taken out of the catalogue, so its buyers stay the only ones
  @Query("select count(i) > 0 from StoreItem i join i.stickers s where s = :sticker")
  boolean sells(Sticker sticker);

}
