package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import com.jayway.jsonpath.JsonPath;
import com.studymatch.enums.Sticker;
import com.studymatch.enums.StoreItemKind;
import com.studymatch.models.CoinTransaction;
import com.studymatch.models.Degree;
import com.studymatch.models.PersonalityProfile;
import com.studymatch.models.StoreItem;
import com.studymatch.models.StoreOffer;
import com.studymatch.models.Student;
import com.studymatch.models.Teacher;
import com.studymatch.repositories.CoinTransactionRepository;
import com.studymatch.repositories.DegreeRepository;
import com.studymatch.repositories.PurchaseRepository;
import com.studymatch.repositories.StoreItemRepository;
import com.studymatch.repositories.StoreOfferRepository;
import com.studymatch.repositories.StudentRepository;
import com.studymatch.repositories.TeacherRepository;
import com.studymatch.services.CoinTransactionService;
import com.studymatch.services.StoreOfferService;

// the store (#550), on a day far ahead so its store is only the items each test puts in it
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class StoreIntegrationTest {

  private static final ZoneId LISBON = ZoneId.of("Europe/Lisbon");
  private static final LocalDate DAY = LocalDate.of(2091, 3, 14);

  @Autowired private MockMvc mvc;
  @Autowired private StudentRepository students;
  @Autowired private TeacherRepository teachers;
  @Autowired private DegreeRepository degrees;
  @Autowired private StoreItemRepository items;
  @Autowired private StoreOfferRepository offers;
  @Autowired private PurchaseRepository purchases;
  @Autowired private CoinTransactionRepository ledger;
  @Autowired private CoinTransactionService coins;
  @MockitoBean private Clock missionClock;

  private Student ana;
  private Student rui;
  private StoreItem frame;
  private StoreItem otherFrame;
  private StoreItem title;
  private StoreItem pack;

  @BeforeEach
  void setUp() {
    when(missionClock.getZone()).thenReturn(LISBON);
    on(DAY);
    Degree degree = degrees.save(new Degree("Store integration degree", 3));
    ana = student("ana", degree);
    rui = student("rui", degree);
    frame = item("IT_FRAME_A", StoreItemKind.FRAME, 100, Set.of());
    otherFrame = item("IT_FRAME_B", StoreItemKind.FRAME, 120, Set.of());
    title = item("IT_TITLE", StoreItemKind.TITLE, 40, Set.of());
    pack = item("IT_PACK", StoreItemKind.STICKER, 30, Set.of(Sticker.SANTA, Sticker.GIFT));
    for (StoreItem item : List.of(frame, otherFrame, title, pack)) {
      offers.save(new StoreOffer(DAY, item));
    }
  }

  private Student student(String name, Degree degree) {
    Student student = students.save(new Student(name + ".store@example.com", name, "password", degree, 1));
    student.generateInstitutionalEmail("studymatch.com");
    student.setMustChangePassword(false);
    student.setPersonalityProfile(new PersonalityProfile(0.5, 0.5, 0.5, 0.5, 0.5));
    return students.saveAndFlush(student);
  }

  private StoreItem item(String code, StoreItemKind kind, int price, Set<Sticker> stickers) {
    return items.save(new StoreItem(code, kind, price, stickers));
  }

  private void on(LocalDate day) {
    when(missionClock.instant()).thenReturn(day.atTime(12, 0).atZone(LISBON).toInstant());
  }

  private void give(Student student, int amount) {
    ledger.saveAndFlush(new CoinTransaction(student.getNumber(), amount, "test:" + amount, Instant.now()));
  }

  private MockHttpServletRequestBuilder as(Student student, MockHttpServletRequestBuilder request) {
    return request.with(user(student.getInstitutionalEmail()).roles("STUDENT")).with(csrf());
  }

  private String sticker(Student from, Student to, Sticker sticker) throws Exception {
    return mvc.perform(as(from, post("/chats/direct/" + to.getNumber() + "/messages"))
        .contentType(MediaType.APPLICATION_JSON).content("{\"sticker\":\"" + sticker + "\"}"))
        .andReturn().getResponse().getContentAsString();
  }

  // today's store

  @Test
  @DisplayName("Today's store has its items cheapest first, with when it changes and what you own")
  void todaysStore() throws Exception {
    // Arrange
    give(ana, 100);
    mvc.perform(as(ana, post("/store/" + title.getId() + "/purchase"))).andExpect(status().isCreated());

    // Act + Assert
    mvc.perform(as(ana, get("/store/")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items.length()").value(4))
        .andExpect(jsonPath("$.items[0].code").value("IT_PACK"))
        .andExpect(jsonPath("$.items[0].stickers.length()").value(2))
        .andExpect(jsonPath("$.items[1].code").value("IT_TITLE"))
        .andExpect(jsonPath("$.items[1].owned").value(true))
        .andExpect(jsonPath("$.items[2].kind").value("FRAME"))
        .andExpect(jsonPath("$.items[2].price").value(100))
        .andExpect(jsonPath("$.items[2].owned").value(false))
        .andExpect(jsonPath("$.changesAt").value("2091-03-15T00:00:00Z"));
    mvc.perform(as(rui, get("/store/"))).andExpect(jsonPath("$.items[1].owned").value(false));
  }

  @Test
  @DisplayName("A store opened just before midnight answers that day's items with that day's changesAt")
  void storeAcrossMidnight() throws Exception {
    // Arrange - the clock reads 23:59:59 the first time and midnight after that
    when(missionClock.instant()).thenReturn(DAY.atTime(23, 59, 59).atZone(LISBON).toInstant(),
        DAY.plusDays(1).atStartOfDay(LISBON).toInstant());

    // Act + Assert
    mvc.perform(as(ana, get("/store/")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items.length()").value(4))
        .andExpect(jsonPath("$.items[0].code").value("IT_PACK"))
        .andExpect(jsonPath("$.changesAt").value("2091-03-15T00:00:00Z"));
  }

  @Test
  @DisplayName("A new day picks its items at random once, the same for everyone, from the active catalogue")
  void newDayPicksOnce() throws Exception {
    // Arrange
    on(DAY.plusDays(1));
    otherFrame.deactivate();

    // Act
    String first = mvc.perform(as(ana, get("/store/"))).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString();
    String second = mvc.perform(as(rui, get("/store/"))).andReturn().getResponse().getContentAsString();

    // Assert
    List<String> codes = JsonPath.read(first, "$.items[*].code");
    assertEquals(Math.min(StoreOfferService.ITEMS_PER_DAY, items.findByActiveTrue().size()), codes.size());
    assertFalse(codes.contains("IT_FRAME_B"));
    assertEquals(codes, JsonPath.read(second, "$.items[*].code"));
  }

  @Test
  @DisplayName("Only students use the store")
  void studentsOnly() throws Exception {
    // Arrange
    Teacher teacher = new Teacher("it.store.viewer@example.com", "it.store.viewer@studymatch.com", "Viewer", "password");
    teacher.setMustChangePassword(false);
    teachers.saveAndFlush(teacher);

    // Act + Assert
    mvc.perform(get("/store/")).andExpect(status().isUnauthorized());
    mvc.perform(get("/store/").with(user(teacher.getInstitutionalEmail()).roles("TEACHER")))
        .andExpect(status().isForbidden());
    mvc.perform(get("/students/me/items").with(user(teacher.getInstitutionalEmail()).roles("TEACHER")))
        .andExpect(status().isForbidden());
  }

  // buying

  @Test
  @DisplayName("Buying takes the price from the coins and the item is yours, once")
  void buyOnce() throws Exception {
    // Arrange
    give(ana, 250);

    // Act + Assert
    mvc.perform(as(ana, post("/store/" + frame.getId() + "/purchase")))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.item.code").value("IT_FRAME_A"))
        .andExpect(jsonPath("$.item.worn").value(false))
        .andExpect(jsonPath("$.balance").value(150));
    mvc.perform(as(ana, post("/store/" + frame.getId() + "/purchase")))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ITEM_ALREADY_OWNED"))
        .andExpect(jsonPath("$.params.item").value(frame.getId()));
    assertEquals(150, coins.balance(ana.getNumber()));
  }

  @Test
  @DisplayName("Without the coins nothing is bought and nothing is taken")
  void notEnoughCoins() throws Exception {
    // Arrange
    give(ana, 90);

    // Act + Assert
    mvc.perform(as(ana, post("/store/" + frame.getId() + "/purchase")))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("NOT_ENOUGH_COINS"))
        .andExpect(jsonPath("$.params.balance").value(90))
        .andExpect(jsonPath("$.params.price").value(100));
    assertEquals(90, coins.balance(ana.getNumber()));
    assertFalse(purchases.existsByStudentNumberAndItemId(ana.getNumber(), frame.getId()));
  }

  @Test
  @DisplayName("Only today's items can be bought, and an item that doesn't exist is NOT_FOUND")
  void onlyTodaysItems() throws Exception {
    // Arrange
    give(ana, 500);
    StoreItem notToday = item("IT_NOT_TODAY", StoreItemKind.TITLE, 10, Set.of());

    // Act + Assert
    mvc.perform(as(ana, post("/store/" + notToday.getId() + "/purchase")))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ITEM_NOT_IN_STORE"))
        .andExpect(jsonPath("$.params.item").value(notToday.getId()));
    mvc.perform(as(ana, post("/store/0/purchase"))).andExpect(status().isNotFound());
    assertEquals(500, coins.balance(ana.getNumber()));
  }

  // wearing

  @Test
  @DisplayName("Wearing puts on one of each kind, and it shows on the profile, in chats and in what you own")
  void wearOneOfEachKind() throws Exception {
    // Arrange
    give(ana, 500);
    for (StoreItem item : List.of(frame, otherFrame, title)) {
      mvc.perform(as(ana, post("/store/" + item.getId() + "/purchase"))).andExpect(status().isCreated());
    }

    // Act
    mvc.perform(as(ana, put("/students/me/items/" + frame.getId() + "/worn"))).andExpect(status().isOk());
    mvc.perform(as(ana, put("/students/me/items/" + title.getId() + "/worn"))).andExpect(status().isOk());
    mvc.perform(as(ana, put("/students/me/items/" + otherFrame.getId() + "/worn")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.FRAME").value("IT_FRAME_B"))
        .andExpect(jsonPath("$.TITLE").value("IT_TITLE"));

    // Assert
    mvc.perform(as(rui, get("/students/" + ana.getNumber() + "/profile")))
        .andExpect(jsonPath("$.wearing.FRAME").value("IT_FRAME_B"))
        .andExpect(jsonPath("$.wearing.TITLE").value("IT_TITLE"));
    mvc.perform(as(ana, get("/students/me/items")))
        .andExpect(jsonPath("$.length()").value(3))
        .andExpect(jsonPath("$[?(@.code == 'IT_FRAME_A')].worn").value(false))
        .andExpect(jsonPath("$[?(@.code == 'IT_FRAME_B')].worn").value(true));
    String message = mvc.perform(as(ana, post("/chats/direct/" + rui.getNumber() + "/messages"))
        .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"Like the frame?\"}"))
        .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
    assertEquals("IT_FRAME_B", JsonPath.read(message, "$.author.wearing.FRAME"));
  }

  @Test
  @DisplayName("Taking off leaves the rest on")
  void takeOff() throws Exception {
    // Arrange
    give(ana, 500);
    for (StoreItem item : List.of(frame, title)) {
      mvc.perform(as(ana, post("/store/" + item.getId() + "/purchase"))).andExpect(status().isCreated());
      mvc.perform(as(ana, put("/students/me/items/" + item.getId() + "/worn"))).andExpect(status().isOk());
    }

    // Act + Assert
    mvc.perform(as(ana, delete("/students/me/items/" + frame.getId() + "/worn")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.FRAME").doesNotExist())
        .andExpect(jsonPath("$.TITLE").value("IT_TITLE"));
  }

  @Test
  @DisplayName("An item you don't own can't be worn or taken off, and a sticker pack isn't worn")
  void wearOnlyWhatYouOwn() throws Exception {
    // Arrange
    give(ana, 500);
    mvc.perform(as(ana, post("/store/" + pack.getId() + "/purchase"))).andExpect(status().isCreated());

    // Act + Assert
    mvc.perform(as(ana, put("/students/me/items/" + frame.getId() + "/worn")))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("ITEM_NOT_OWNED"))
        .andExpect(jsonPath("$.params.item").value(frame.getId()));
    mvc.perform(as(ana, delete("/students/me/items/" + frame.getId() + "/worn")))
        .andExpect(status().isForbidden());
    mvc.perform(as(ana, put("/students/me/items/" + pack.getId() + "/worn")))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("ITEM_NOT_WEARABLE"));
  }

  // stickers

  @Test
  @DisplayName("A sticker the store sells is only sent by whoever bought it, and the free ones still go")
  void paidStickers() throws Exception {
    // Arrange
    give(ana, 100);

    // Act + Assert
    assertEquals("STICKER_NOT_OWNED", JsonPath.read(sticker(ana, rui, Sticker.SANTA), "$.code"));
    assertEquals("HELLO", JsonPath.read(sticker(ana, rui, Sticker.HELLO), "$.sticker"));
    mvc.perform(as(ana, post("/store/" + pack.getId() + "/purchase"))).andExpect(status().isCreated());
    assertEquals("SANTA", JsonPath.read(sticker(ana, rui, Sticker.SANTA), "$.sticker"));
    assertEquals("GIFT", JsonPath.read(sticker(ana, rui, Sticker.GIFT), "$.sticker"));
    assertEquals("STICKER_NOT_OWNED", JsonPath.read(sticker(rui, ana, Sticker.GIFT), "$.code"));
  }

}
