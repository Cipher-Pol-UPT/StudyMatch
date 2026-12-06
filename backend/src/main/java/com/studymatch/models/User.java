package com.studymatch.models;

import java.time.LocalDateTime;
import java.util.Map;

import org.hibernate.annotations.ColumnDefault;

import com.studymatch.enums.AccountStatus;
import com.studymatch.enums.Role;
import com.studymatch.enums.StoreItemKind;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Inheritance;
import jakarta.persistence.InheritanceType;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Entity
@Table(name = "users")
@Inheritance(strategy = InheritanceType.JOINED)
public abstract class User {

  public static final int RESET_CODE_VALID_MINUTES = 15;
  public static final int MAX_RESET_ATTEMPTS = 5;

  @Id
  @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "user_seq")
  @SequenceGenerator(name = "user_seq", sequenceName = "user_sequence", initialValue = 50000, allocationSize = 1)
  @Column(name = "number", nullable = false)
  private Long number;

  @NotBlank
  @Email
  @Column(unique = true)
  private String personalEmail;

  @Email
  @Column(unique = true)
  private String institutionalEmail;

  @NotBlank
  private String name;

  @NotBlank
  private String password;

  private boolean mustChangePassword = true;

  @Enumerated(EnumType.STRING)
  @NotNull
  private AccountStatus accountStatus;

  @Size(max = 500)
  private String blockReason;

  // forgot password: only the hash of the code is stored, never the code itself
  private String resetCodeHash;

  private LocalDateTime resetCodeExpiresAt;

  @ColumnDefault("0")
  private int resetCodeAttempts;

  // sha-256 of the calendar link's token (#454), the token is only shown once when it's made
  @Column(length = 64, unique = true)
  private String calendarTokenHash;

  // one of the app's developers (#545), any role. Only backend/scripts/developers.sql sets it, so there's no setter
  @ColumnDefault("false")
  private boolean developer;

  protected User() {
  }

  public User(String personalEmail, String name, String password) {
    this(personalEmail, name, password, AccountStatus.ACTIVE);
  }

  public User(String personalEmail, String name, String password, AccountStatus accountStatus) {
    this.personalEmail = personalEmail;
    this.name = name;
    this.password = password;
    this.accountStatus = accountStatus;
  }

  public Long getNumber() {
    return number;
  }

  public String getPersonalEmail() {
    return personalEmail;
  }

  public void setPersonalEmail(String personalEmail) {
    this.personalEmail = personalEmail;
  }

  public String getInstitutionalEmail() {
    return institutionalEmail;
  }

  protected void setInstitutionalEmail(String institutionalEmail) {
    this.institutionalEmail = institutionalEmail;
  }

  public String getName() {
    return name;
  }

  public void setName(String name) {
    this.name = name;
  }

  public String getPassword() {
    return password;
  }

  public void setPassword(String password) {
    this.password = password;
  }

  public boolean isMustChangePassword() {
    return mustChangePassword;
  }

  public void setMustChangePassword(boolean mustChangePassword) {
    this.mustChangePassword = mustChangePassword;
  }

  public AccountStatus getAccountStatus() {
    return accountStatus;
  }

  public boolean isBlocked() {
    return accountStatus == AccountStatus.BLOCKED;
  }

  // every account can be blocked unless its type says otherwise
  protected boolean canBeBlocked() {
    return true;
  }

  public void checkCanBeBlocked() {
    if (!canBeBlocked()) {
      throw new StudyMatchException(ErrorCode.ADMIN_CANNOT_BE_BLOCKED);
    }
    if (isBlocked()) {
      throw new StudyMatchException(ErrorCode.ACCOUNT_ALREADY_BLOCKED);
    }
  }

  public void block(String reason) {
    checkCanBeBlocked();
    this.accountStatus = AccountStatus.BLOCKED;
    this.blockReason = reason;
  }

  // the reason only made sense while blocked, so it goes too
  public void unblock() {
    if (!isBlocked()) {
      throw new StudyMatchException(ErrorCode.ACCOUNT_NOT_BLOCKED);
    }
    this.accountStatus = AccountStatus.ACTIVE;
    this.blockReason = null;
  }

  public String getBlockReason() {
    return blockReason;
  }

  public boolean requiresPersonalityTest() {
    return false;
  }

  // a new code replaces any previous one, with a fresh time window and attempt count
  public void startPasswordReset(String codeHash) {
    this.resetCodeHash = codeHash;
    this.resetCodeExpiresAt = LocalDateTime.now().plusMinutes(RESET_CODE_VALID_MINUTES);
    this.resetCodeAttempts = 0;
  }

  // a code was sent and hasn't expired, a burned one is already cleared
  public boolean hasActiveResetCode() {
    return resetCodeHash != null && LocalDateTime.now().isBefore(resetCodeExpiresAt);
  }

  // the code is burned once the attempts run out, so it can't be guessed
  public void registerFailedResetAttempt() {
    resetCodeAttempts++;
    if (resetCodeAttempts >= MAX_RESET_ATTEMPTS) {
      clearPasswordReset();
    }
  }

  public void clearPasswordReset() {
    this.resetCodeHash = null;
    this.resetCodeExpiresAt = null;
    this.resetCodeAttempts = 0;
  }

  public String getResetCodeHash() {
    return resetCodeHash;
  }

  public LocalDateTime getResetCodeExpiresAt() {
    return resetCodeExpiresAt;
  }

  public int getResetCodeAttempts() {
    return resetCodeAttempts;
  }

  public boolean hasCalendarLink() {
    return calendarTokenHash != null;
  }

  // the first link and New link both land here, and the old one stops working
  public void replaceCalendarToken(String tokenHash) {
    this.calendarTokenHash = tokenHash;
  }

  public boolean isDeveloper() {
    return developer;
  }

  // the store items worn (#550), each kind's code. Only students buy them, so it's empty for everyone else
  public Map<StoreItemKind, String> getWearing() {
    return Map.of();
  }

  public abstract Role getRole();

}
