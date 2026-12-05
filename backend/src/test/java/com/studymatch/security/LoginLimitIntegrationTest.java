package com.studymatch.security;

import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.models.Teacher;
import com.studymatch.repositories.TeacherRepository;

// the limiter lives as long as the app does, so every test logs in from its own ip with its own email
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class LoginLimitIntegrationTest {

  private static final String PASSWORD = "Test1234";

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private TeacherRepository teacherRepository;

  @Autowired
  private PasswordEncoder passwordEncoder;

  private String email;
  private String ip;

  @BeforeEach
  void setUp() {
    String id = UUID.randomUUID().toString().substring(0, 8);
    email = "it.limit." + id + "@studymatch.com";
    ip = "198.18." + (id.hashCode() & 0xff) + "." + ((id.hashCode() >> 8) & 0xff);
    Teacher teacher = new Teacher("it.limit." + id + "@example.com", email, "Test Teacher", passwordEncoder.encode(PASSWORD));
    teacher.setMustChangePassword(false);
    teacherRepository.save(teacher);
  }

  private ResultActions login(String as, String password, String from) throws Exception {
    return mockMvc.perform(post("/users/login").with(csrf())
        .with(request -> {
          request.setRemoteAddr(from);
          return request;
        })
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + as + "\",\"password\":\"" + password + "\"}"));
  }

  private void failTimes(String as, int times) throws Exception {
    for (int i = 0; i < times; i++) {
      login(as, "WrongPass1", ip).andExpect(status().isUnauthorized());
    }
  }

  @Test
  @DisplayName("After 5 wrong passwords the right one is 429 TOO_MANY_LOGIN_ATTEMPTS, with how long to wait, and no session")
  void accountLimit() throws Exception {
    // Arrange
    failTimes(email, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT);

    // Act
    MvcResult result = login(email, PASSWORD, ip)
        .andExpect(status().isTooManyRequests())
        .andExpect(jsonPath("$.code").value("TOO_MANY_LOGIN_ATTEMPTS"))
        // 15 minutes from the first failure, a little less by the time the 6th comes in
        .andExpect(jsonPath("$.params.retryAfter", allOf(greaterThan(880), lessThanOrEqualTo(900))))
        .andExpect(jsonPath("$.params.minutes").value(15))
        .andReturn();

    // Assert
    assertNull(result.getRequest().getSession(false));
  }

  @Test
  @DisplayName("The limit follows the account, so another ip is refused too")
  void accountLimitFromAnotherIp() throws Exception {
    // Arrange
    failTimes(email, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT);

    // Act + Assert
    login(email, PASSWORD, "192.0.2.200").andExpect(status().isTooManyRequests());
  }

  @Test
  @DisplayName("A successful login starts the account's count again")
  void successResets() throws Exception {
    // Arrange
    failTimes(email, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT - 1);
    login(email, PASSWORD, ip).andExpect(status().isOk());

    // Act - 4 more wrong ones would be 8 in a row without the reset
    failTimes(email, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT - 1);

    // Assert
    login(email, PASSWORD, ip).andExpect(status().isOk());
  }

  @Test
  @DisplayName("An email nobody has gets the same 401s and then the same 429, so it doesn't say the account is missing")
  void unknownEmail() throws Exception {
    // Arrange
    String nobody = "nobody." + email;
    failTimes(nobody, LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT);

    // Act + Assert
    login(nobody, PASSWORD, ip)
        .andExpect(status().isTooManyRequests())
        .andExpect(jsonPath("$.code").value("TOO_MANY_LOGIN_ATTEMPTS"));
  }

  @Test
  @DisplayName("One ip guessing on many accounts is stopped after 20 failures, even on an account it never tried")
  void ipLimit() throws Exception {
    // Arrange - 4 tries on each of 5 accounts, none of them reaches its own limit
    for (int account = 0; account < LoginAttemptLimiter.MAX_FAILURES_PER_IP / 4; account++) {
      failTimes(account + "." + email, 4);
    }

    // Act + Assert - the right password, on an account with no failures
    login(email, PASSWORD, ip)
        .andExpect(status().isTooManyRequests())
        .andExpect(jsonPath("$.code").value("TOO_MANY_LOGIN_ATTEMPTS"));
    login(email, PASSWORD, "192.0.2.201").andExpect(status().isOk());
  }

  @Test
  @DisplayName("Wrong passwords sent all at once still stop after 5, the others are 429 before the password is checked")
  void concurrentLogins() throws Exception {
    // Arrange - an email nobody has, the other threads can't see this test's teacher before it rolls back
    String nobody = "nobody." + email;
    int logins = 12;
    ExecutorService pool = Executors.newFixedThreadPool(logins);
    CountDownLatch start = new CountDownLatch(1);
    List<Future<Integer>> statuses = new ArrayList<>();

    // Act
    try {
      for (int i = 0; i < logins; i++) {
        String from = "192.0.2." + (100 + i);
        statuses.add(pool.submit(() -> {
          start.await();
          return login(nobody, "WrongPass1", from).andReturn().getResponse().getStatus();
        }));
      }
      start.countDown();
      List<Integer> answers = new ArrayList<>();
      for (Future<Integer> status : statuses) {
        answers.add(status.get(30, TimeUnit.SECONDS));
      }

      // Assert
      assertEquals(LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT, answers.stream().filter(code -> code == 401).count());
      assertEquals(logins - LoginAttemptLimiter.MAX_FAILURES_PER_ACCOUNT, answers.stream().filter(code -> code == 429).count());
    } finally {
      pool.shutdownNow();
    }
  }

}
