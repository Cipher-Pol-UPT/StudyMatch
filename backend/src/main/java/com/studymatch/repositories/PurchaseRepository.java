package com.studymatch.repositories;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.studymatch.enums.Sticker;
import com.studymatch.models.Purchase;

public interface PurchaseRepository extends JpaRepository<Purchase, Long> {

  boolean existsByStudentNumberAndItemId(Long studentNumber, Long itemId);

  Optional<Purchase> findByStudentNumberAndItemId(Long studentNumber, Long itemId);

  // newest first, the id breaks a tie
  @Query("select p from Purchase p join fetch p.item where p.student.number = :studentNumber "
      + "order by p.boughtAt desc, p.id desc")
  List<Purchase> findByStudentNumber(Long studentNumber);

  @Query("select count(p) > 0 from Purchase p join p.item.stickers s where p.student.number = :studentNumber "
      + "and s = :sticker")
  boolean ownsSticker(Long studentNumber, Sticker sticker);

}
