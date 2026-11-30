package com.studymatch.models;

import com.studymatch.enums.RoomType;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

// GR12: never deleted, only deactivated. a room is a space of the campus model (#478), like p4/s401: the frontend
// draws where it is, so the backend keeps no place on the floor and nobody registers, edits or moves rooms
@Entity
public class Room {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @NotBlank
  @Column(unique = true)
  private String code;

  @NotBlank
  private String building;

  private int floor;

  @NotNull
  @Enumerated(EnumType.STRING)
  private RoomType type;

  @Min(1)
  private int capacity;

  // the space's key on the model, the floor and its id. only the seed sets it, and rooms from before the model
  // get theirs there too, so the column can't start out not null on a database that already has rooms
  @Column(unique = true)
  private String space;

  private boolean active = true;

  protected Room() {
  }

  public Room(String code, String building, int floor, RoomType type, int capacity, String space) {
    this.code = code;
    this.building = building;
    this.floor = floor;
    this.type = type;
    this.capacity = capacity;
    this.space = space;
  }

  public Long getId() {
    return id;
  }

  public String getCode() {
    return code;
  }

  public String getBuilding() {
    return building;
  }

  public int getFloor() {
    return floor;
  }

  public RoomType getType() {
    return type;
  }

  public int getCapacity() {
    return capacity;
  }

  public String getSpace() {
    return space;
  }

  public boolean isActive() {
    return active;
  }

  public void setActive(boolean active) {
    this.active = active;
  }

  // two evaluation sessions booked in the same room at once wait for each other (GR14)
  public static String bookingKey(Long id) {
    return "booking|" + id;
  }

}
