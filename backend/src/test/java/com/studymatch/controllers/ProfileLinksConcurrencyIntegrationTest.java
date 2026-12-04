package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.studymatch.enums.ProfileLink;
import com.studymatch.models.Degree;
import com.studymatch.models.Student;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.services.StudentService;

// the same student saving their links from two tabs at once (#547). real commits, so it cleans up after itself
@SpringBootTest
@ActiveProfiles("test")
class ProfileLinksConcurrencyIntegrationTest {

  // long enough for the other thread to reach the lock and be seen waiting
  private static final long WAITING_MILLIS = 700;

  @Autowired
  private StudentService studentService;

  @Autowired
  private StudentRepository studentRepository;

  @Autowired
  private DegreeRepository degreeRepository;

  @Autowired
  private PlatformTransactionManager transactionManager;

  private final ExecutorService otherThread = Executors.newSingleThreadExecutor();
  private TransactionTemplate transaction;

  private Degree degree;
  private Student ana;

  @BeforeEach
  void setUp() {
    transaction = new TransactionTemplate(transactionManager);
    degree = degreeRepository.save(new Degree("IT Concurrent Links Degree", 3));
    ana = studentRepository.save(new Student("it.concurrent.links@example.com", "IT Concurrent Links", "hash", degree,
        1));
  }

  @AfterEach
  void cleanUp() {
    otherThread.shutdownNow();
    studentRepository.deleteById(ana.getNumber());
    degreeRepository.delete(degree);
  }

  @Test
  @DisplayName("Two saves at once: the second waits for the first, then the links are the second's whole map")
  void secondSaveWaitsThenReplacesEverything() throws Exception {
    // Arrange
    Map<ProfileLink, String> firstTab = Map.of(ProfileLink.GITHUB, "first-tab", ProfileLink.X, "first_tab");
    Map<ProfileLink, String> secondTab = Map.of(ProfileLink.GITHUB, "second-tab", ProfileLink.INSTAGRAM, "second.tab");
    Future<?>[] second = new Future<?>[1];

    // Act - the first is saved but not committed when the second starts
    transaction.executeWithoutResult(status -> {
      studentService.updateLinks(ana.getNumber(), firstTab);
      second[0] = otherThread.submit(() -> studentService.updateLinks(ana.getNumber(), secondTab));
      assertThrows(TimeoutException.class, () -> second[0].get(WAITING_MILLIS, TimeUnit.MILLISECONDS));
    });
    second[0].get(5, TimeUnit.SECONDS);

    // Assert - nothing left of the first, not its X
    Map<ProfileLink, String> saved = transaction.execute(status ->
        studentRepository.findById(ana.getNumber()).orElseThrow().getLinks());
    assertEquals(secondTab, saved);
  }

}
