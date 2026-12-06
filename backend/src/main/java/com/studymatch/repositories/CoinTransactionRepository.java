package com.studymatch.repositories;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.studymatch.models.CoinTransaction;

public interface CoinTransactionRepository extends JpaRepository<CoinTransaction, Long> {

  @Query("select coalesce(sum(t.amount), 0) from CoinTransaction t where t.studentNumber = :studentNumber")
  long balance(Long studentNumber);

  Optional<CoinTransaction> findByStudentNumberAndReference(Long studentNumber, String reference);
}
