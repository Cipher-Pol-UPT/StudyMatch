package com.studymatch.repositories;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import com.studymatch.models.HomeLayout;

import jakarta.persistence.LockModeType;

public interface HomeLayoutRepository extends JpaRepository<HomeLayout, Long> {

  Optional<HomeLayout> findByUserNumber(Long number);

  // an empty layout if there's none yet, so two first saves at once don't both insert it
  @Modifying
  @Query(nativeQuery = true, value = """
      insert into home_layout (user_number) values (:number)
      on conflict (user_number) do nothing""")
  void createIfMissing(Long number);

  // the layout to change, one save at a time
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select l from HomeLayout l where l.user.number = :number")
  Optional<HomeLayout> lockByUserNumber(Long number);

}
