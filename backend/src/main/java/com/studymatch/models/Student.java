package com.studymatch.models;

import java.time.LocalDate;
import java.util.Collections;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

import com.studymatch.enums.Language;
import com.studymatch.enums.ProfileLink;
import com.studymatch.enums.Role;
import com.studymatch.enums.StatuteType;
import com.studymatch.enums.StoreItemKind;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.utils.ImageDataUrls;

import jakarta.persistence.CascadeType;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.MapKeyEnumerated;
import jakarta.persistence.OneToOne;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Entity
public class Student extends User {

  public static final int MAX_BANNER_BYTES = 5 * 1024 * 1024;

  public static final int MAX_PFP_BYTES = 1024 * 1024;

  @ManyToOne
  @NotNull
  private Degree degree;

  @Min(1)
  private int curricularYear;

  @OneToOne(cascade = CascadeType.ALL, orphanRemoval = true)
  private PersonalityProfile personalityProfile;

  @Column(columnDefinition = "TEXT")
  private String banner;

  @Size(max = 500)
  private String aboutMe;

  @ElementCollection
  private Set<@NotBlank @Size(max = 50) String> skills = new HashSet<>();

  @ElementCollection
  private Set<@NotBlank @Size(max = 50) String> interests = new HashSet<>();

  @Column(columnDefinition = "TEXT")
  private String pfp;

  @ElementCollection
  @Enumerated(EnumType.STRING)
  private Set<Language> languages = new HashSet<>();

  // only the links the student filled in, each one already checked by its ProfileLink (#547)
  @ElementCollection
  @CollectionTable(name = "student_links")
  @MapKeyEnumerated(EnumType.STRING)
  @MapKeyColumn(name = "platform")
  @Column(name = "link", length = ProfileLink.MAX_LENGTH, nullable = false)
  private Map<ProfileLink, String> links = new EnumMap<>(ProfileLink.class);

  @Enumerated(EnumType.STRING)
  private StatuteType statuteType;

  private LocalDate statuteEndDate;

  // the store items worn, one of each kind (#550). Loaded with the student, since every profile and every name in a
  // chat shows them
  @ManyToMany(fetch = FetchType.EAGER)
  @JoinTable(name = "student_worn_items", joinColumns = @JoinColumn(name = "student_id"),
      inverseJoinColumns = @JoinColumn(name = "item_id"))
  private Set<StoreItem> worn = new HashSet<>();

  protected Student() {
  }

  public Student(String personalEmail, String name, String password, Degree degree, int curricularYear) {
    super(personalEmail, name, password);
    this.degree = degree;
    this.curricularYear = curricularYear;
  }

  // A student without an assigned number can only match the same instance.
  static boolean sameIdentity(Student student, Student other) {
    Long number = student.getNumber();
    return number == null ? student == other : number.equals(other.getNumber());
  }

  // <number>@students.<domain>, and the number only exists after the first save
  public void generateInstitutionalEmail(String domain) {
    if (getNumber() == null) {
      throw new IllegalStateException("Student must be saved before generating the institutional email");
    }
    setInstitutionalEmail(getNumber() + "@students." + domain);
  }

  public Degree getDegree() {
    return degree;
  }

  public void setDegree(Degree degree) {
    this.degree = degree;
  }

  public int getCurricularYear() {
    return curricularYear;
  }

  public void setCurricularYear(int curricularYear) {
    this.curricularYear = curricularYear;
  }

  public PersonalityProfile getPersonalityProfile() {
    return personalityProfile;
  }

  public void setPersonalityProfile(PersonalityProfile personalityProfile) {
    this.personalityProfile = personalityProfile;
  }

  public String getBanner() {
    return banner;
  }

  public void setBanner(String banner) {
    if (banner != null && !ImageDataUrls.isValidImage(banner, MAX_BANNER_BYTES)) {
      throw new StudyMatchException(ErrorCode.INVALID_BANNER);
    }
    this.banner = banner;
  }

  public String getAboutMe() {
    return aboutMe;
  }

  public void setAboutMe(String aboutMe) {
    this.aboutMe = aboutMe;
  }

  public Set<String> getSkills() {
    return Collections.unmodifiableSet(skills);
  }

  public void setSkills(Set<String> skills) {
    this.skills.clear();
    this.skills.addAll(skills);
  }

  public Set<String> getInterests() {
    return Collections.unmodifiableSet(interests);
  }

  public void setInterests(Set<String> interests) {
    this.interests.clear();
    this.interests.addAll(interests);
  }

  public String getPfp() {
    return pfp;
  }

  public void setPfp(String pfp) {
    if (pfp != null && !ImageDataUrls.isValidImage(pfp, MAX_PFP_BYTES)) {
      throw new StudyMatchException(ErrorCode.INVALID_PROFILE_PHOTO);
    }
    this.pfp = pfp;
  }

  public Set<Language> getLanguages() {
    return Collections.unmodifiableSet(languages);
  }

  public void setLanguages(Set<Language> languages) {
    if (languages.isEmpty()) {
      throw new StudyMatchException(ErrorCode.AT_LEAST_ONE_LANGUAGE_REQUIRED);
    }
    this.languages.clear();
    this.languages.addAll(languages);
  }

  // in the platforms' order, whatever order the database gives them back in
  public Map<ProfileLink, String> getLinks() {
    return links.isEmpty() ? Map.of() : Collections.unmodifiableMap(new EnumMap<>(links));
  }

  // every link after the change: one left out, null or blank is removed, the rest are checked and replace the old ones
  public void setLinks(Map<ProfileLink, String> links) {
    Map<ProfileLink, String> checked = new EnumMap<>(ProfileLink.class);
    links.forEach((link, value) -> {
      if (value != null && !value.isBlank()) {
        checked.put(link, link.check(value));
      }
    });
    this.links.clear();
    this.links.putAll(checked);
  }

  public StatuteType getStatuteType() {
    return statuteType;
  }

  public LocalDate getStatuteEndDate() {
    return statuteEndDate;
  }

  // still active on its end date, it expires the day after
  public boolean hasActiveStatute() {
    return statuteType != null && !statuteEndDate.isBefore(LocalDate.now());
  }

  public void assignStatute(StatuteType statuteType, LocalDate statuteEndDate) {
    if (statuteEndDate.isBefore(LocalDate.now())) {
      throw new StudyMatchException(ErrorCode.STATUTE_END_DATE_IN_PAST);
    }
    this.statuteType = statuteType;
    this.statuteEndDate = statuteEndDate;
  }

  // an expired one is still stored, so it can be ended too
  public void removeStatute() {
    if (statuteType == null) {
      throw new StudyMatchException(ErrorCode.STUDENT_HAS_NO_STATUTE);
    }
    this.statuteType = null;
    this.statuteEndDate = null;
  }

  @Override
  // no profile means no test this year, starting a new academic year wipes them
  public boolean requiresPersonalityTest() {
    return personalityProfile == null;
  }

  @Override
  public Role getRole() {
    return Role.STUDENT;
  }

  // puts it on in place of the one of its kind. Whether they own it is the store's to check
  public void wear(StoreItem item) {
    if (!item.getKind().isWearable()) {
      throw new StudyMatchException(ErrorCode.ITEM_NOT_WEARABLE, Map.of("item", item.getId()));
    }
    worn.removeIf(other -> other.getKind() == item.getKind());
    worn.add(item);
  }

  // nothing happens if it isn't worn
  public void takeOff(StoreItem item) {
    worn.removeIf(other -> other.getId().equals(item.getId()));
  }

  @Override
  public Map<StoreItemKind, String> getWearing() {
    Map<StoreItemKind, String> wearing = new EnumMap<>(StoreItemKind.class);
    worn.forEach(item -> wearing.put(item.getKind(), item.getCode()));
    return Collections.unmodifiableMap(wearing);
  }

}
