package com.studymatch.repositories;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.studymatch.models.StoreOffer;

public interface StoreOfferRepository extends JpaRepository<StoreOffer, Long> {

  // cheapest first, the id breaks a tie
  @Query("select o from StoreOffer o join fetch o.item i where o.day = :day order by i.price, i.id")
  List<StoreOffer> findByDay(LocalDate day);

  boolean existsByDayAndItemId(LocalDate day, Long itemId);

  // the first two to open the store on a new day wait on a lock named after it, so only one picks its items. the void
  // function in from gives one row, so there's something to return
  @Query(value = "select 1 from pg_advisory_xact_lock(hashtext(:key))", nativeQuery = true)
  int lock(String key);

}
