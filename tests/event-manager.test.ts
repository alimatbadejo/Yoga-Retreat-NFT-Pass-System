import { describe, it, expect, beforeEach } from "vitest";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_EVENT_ID = 101;
const ERR_INVALID_NAME = 102;
const ERR_INVALID_LOCATION = 103;
const ERR_INVALID_DATE = 104;
const ERR_INVALID_CAPACITY = 105;
const ERR_INVALID_PRICE = 106;
const ERR_EVENT_ALREADY_EXISTS = 107;
const ERR_EVENT_NOT_FOUND_FOUND = 108;
const ERR_INVALID_START = 109;
const ERR_INVALID_END = 110;
const ERR_INVALID_STATUS = 111;
const ERR_UPDATE_NOT_ALLOWED = 112;
const ERR_INVALID_UPDATE_PARAM = 113;
const ERR_MAX_EVENTS_EXCEEDED = 114;
const ERR_INVALID_CATEGORY = 115;
const ERR_INVALID_ROYALTY = 116;
const ERR_INVALID_ORGANIZER = 117;
const ERR_INVALID_DESCRIPTION = 118;
const ERR_INVALID_IMAGE = 119;
const ERR_INVALID_TAGS = 120;

interface Event {
  name: string;
  location: string;
  date: string;
  startBlock: number;
  endBlock: number;
  capacity: number;
  price: number;
  organizer: string;
  category: string;
  royaltyRate: number;
  description: string;
  imageUrl: string;
  tags: string[];
  status: boolean;
  timestamp: number;
}

interface EventUpdate {
  updateName: string;
  updateLocation: string;
  updateDate: string;
  updateCapacity: number;
  updatePrice: number;
  updateTimestamp: number;
  updater: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class EventManagerMock {
  state: {
    nextEventId: number;
    maxEvents: number;
    creationFee: number;
    authorityContract: string | null;
    events: Map<number, Event>;
    eventsByOrganizer: Map<string, number[]>;
    eventUpdates: Map<number, EventUpdate>;
  } = {
    nextEventId: 1,
    maxEvents: 1000,
    creationFee: 1000,
    authorityContract: null,
    events: new Map(),
    eventsByOrganizer: new Map(),
    eventUpdates: new Map(),
  };
  blockHeight: number = 100;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextEventId: 1,
      maxEvents: 1000,
      creationFee: 1000,
      authorityContract: null,
      events: new Map(),
      eventsByOrganizer: new Map(),
      eventUpdates: new Map(),
    };
    this.blockHeight = 100;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") {
      return { ok: false, value: ERR_INVALID_ORGANIZER };
    }
    if (this.state.authorityContract !== null) {
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    }
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setMaxEvents(newMax: number): Result<boolean> {
    if (newMax <= 0) return { ok: false, value: ERR_INVALID_UPDATE_PARAM };
    if (!this.state.authorityContract)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.maxEvents = newMax;
    return { ok: true, value: true };
  }

  setCreationFee(newFee: number): Result<boolean> {
    if (newFee < 0) return { ok: false, value: ERR_INVALID_UPDATE_PARAM };
    if (!this.state.authorityContract)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.creationFee = newFee;
    return { ok: true, value: true };
  }

  createEvent(
    name: string,
    location: string,
    date: string,
    startBlock: number,
    endBlock: number,
    capacity: number,
    price: number,
    category: string,
    royaltyRate: number,
    description: string,
    imageUrl: string,
    tags: string[]
  ): Result<number> {
    if (this.state.nextEventId >= this.state.maxEvents)
      return { ok: false, value: ERR_MAX_EVENTS_EXCEEDED };
    if (!name || name.length > 100)
      return { ok: false, value: ERR_INVALID_NAME };
    if (!location || location.length > 100)
      return { ok: false, value: ERR_INVALID_LOCATION };
    if (!date || date.length > 20)
      return { ok: false, value: ERR_INVALID_DATE };
    if (capacity <= 0 || capacity > 1000)
      return { ok: false, value: ERR_INVALID_CAPACITY };
    if (price < 0) return { ok: false, value: ERR_INVALID_PRICE };
    if (startBlock <= this.blockHeight)
      return { ok: false, value: ERR_INVALID_START };
    if (endBlock <= startBlock) return { ok: false, value: ERR_INVALID_END };
    if (!["wellness", "adventure", "meditation", "fitness"].includes(category))
      return { ok: false, value: ERR_INVALID_CATEGORY };
    if (royaltyRate > 10) return { ok: false, value: ERR_INVALID_ROYALTY };
    if (description.length > 512)
      return { ok: false, value: ERR_INVALID_DESCRIPTION };
    if (imageUrl.length > 256) return { ok: false, value: ERR_INVALID_IMAGE };
    if (tags.length > 20) return { ok: false, value: ERR_INVALID_TAGS };
    if (!this.state.authorityContract)
      return { ok: false, value: ERR_NOT_AUTHORIZED };

    this.stxTransfers.push({
      amount: this.state.creationFee,
      from: this.caller,
      to: this.state.authorityContract!,
    });

    const id = this.state.nextEventId;
    const event: Event = {
      name,
      location,
      date,
      startBlock,
      endBlock,
      capacity,
      price,
      organizer: this.caller,
      category,
      royaltyRate,
      description,
      imageUrl,
      tags,
      status: true,
      timestamp: this.blockHeight,
    };
    this.state.events.set(id, event);
    const organizerEvents = this.state.eventsByOrganizer.get(this.caller) || [];
    organizerEvents.push(id);
    this.state.eventsByOrganizer.set(this.caller, organizerEvents);
    this.state.nextEventId++;
    return { ok: true, value: id };
  }

  getEvent(id: number): Event | null {
    return this.state.events.get(id) || null;
  }

  getEventsByOrganizer(organizer: string): number[] | null {
    return this.state.eventsByOrganizer.get(organizer) || null;
  }

  updateEvent(
    eventId: number,
    updateName: string,
    updateLocation: string,
    updateDate: string,
    updateCapacity: number,
    updatePrice: number
  ): Result<boolean> {
    const event = this.state.events.get(eventId);
    if (!event) return { ok: false, value: ERR_EVENT_NOT_FOUND };
    if (event.organizer !== this.caller)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (!updateName || updateName.length > 100)
      return { ok: false, value: ERR_INVALID_NAME };
    if (!updateLocation || updateLocation.length > 100)
      return { ok: false, value: ERR_INVALID_LOCATION };
    if (!updateDate || updateDate.length > 20)
      return { ok: false, value: ERR_INVALID_DATE };
    if (updateCapacity <= 0 || updateCapacity > 1000)
      return { ok: false, value: ERR_INVALID_CAPACITY };
    if (updatePrice < 0) return { ok: false, value: ERR_INVALID_PRICE };

    const updated: Event = {
      ...event,
      name: updateName,
      location: updateLocation,
      date: updateDate,
      capacity: updateCapacity,
      price: updatePrice,
      timestamp: this.blockHeight,
    };
    this.state.events.set(eventId, updated);
    this.state.eventUpdates.set(eventId, {
      updateName,
      updateLocation,
      updateDate,
      updateCapacity,
      updatePrice,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
    });
    return { ok: true, value: true };
  }

  cancelEvent(eventId: number): Result<boolean> {
    const event = this.state.events.get(eventId);
    if (!event) return { ok: false, value: ERR_EVENT_NOT_FOUND };
    if (event.organizer !== this.caller)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (this.blockHeight >= event.startBlock)
      return { ok: false, value: ERR_UPDATE_NOT_ALLOWED };
    this.state.events.set(eventId, {
      ...event,
      status: false,
      timestamp: this.blockHeight,
    });
    return { ok: true, value: true };
  }

  getEventCount(): Result<number> {
    return { ok: true, value: this.state.nextEventId };
  }
}

describe("EventManager", () => {
  let contract: EventManagerMock;

  beforeEach(() => {
    contract = new EventManagerMock();
    contract.reset();
  });

  it("creates an event successfully", () => {
    contract.setAuthorityContract("ST2AUTH");
    const result = contract.createEvent(
      "Mountain Yoga Retreat",
      "Himalayas",
      "2025-09-26",
      200,
      300,
      50,
      1000,
      "wellness",
      5,
      "7-day intensive yoga retreat with meditation and nature walks.",
      "https://example.com/image.jpg",
      ["yoga", "meditation", "nature"]
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(1);

    const event = contract.getEvent(1);
    expect(event?.name).toBe("Mountain Yoga Retreat");
    expect(event?.location).toBe("Himalayas");
    expect(event?.date).toBe("2025-09-26");
    expect(event?.capacity).toBe(50);
    expect(event?.price).toBe(1000);
    expect(event?.category).toBe("wellness");
    expect(event?.royaltyRate).toBe(5);
    expect(event?.status).toBe(true);
    expect(contract.stxTransfers).toEqual([
      { amount: 1000, from: "ST1TEST", to: "ST2AUTH" },
    ]);
  });

  it("rejects event creation without authority", () => {
    const result = contract.createEvent(
      "Test Event",
      "Location",
      "2025-09-26",
      200,
      300,
      50,
      1000,
      "wellness",
      5,
      "Description",
      "https://image.jpg",
      ["tag1"]
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("rejects invalid start block", () => {
    contract.setAuthorityContract("ST2AUTH");
    const result = contract.createEvent(
      "Test Event",
      "Location",
      "2025-09-26",
      50,
      300,
      50,
      1000,
      "wellness",
      5,
      "Description",
      "https://image.jpg",
      ["tag1"]
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_START);
  });

  it("updates an event successfully", () => {
    contract.setAuthorityContract("ST2AUTH");
    contract.createEvent(
      "Old Event",
      "Old Location",
      "2025-09-26",
      200,
      300,
      50,
      1000,
      "wellness",
      5,
      "Old desc",
      "https://old.jpg",
      ["old"]
    );
    const result = contract.updateEvent(
      1,
      "New Event",
      "New Location",
      "2025-10-01",
      75,
      1500
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const event = contract.getEvent(1);
    expect(event?.name).toBe("New Event");
    expect(event?.location).toBe("New Location");
    expect(event?.date).toBe("2025-10-01");
    expect(event?.capacity).toBe(75);
    expect(event?.price).toBe(1500);
  });

  it("rejects update by non-organizer", () => {
    contract.setAuthorityContract("ST2AUTH");
    contract.createEvent(
      "Test Event",
      "Location",
      "2025-09-26",
      200,
      300,
      50,
      1000,
      "wellness",
      5,
      "Desc",
      "https://img.jpg",
      ["tag"]
    );
    contract.caller = "ST3FAKE";
    const result = contract.updateEvent(
      1,
      "Hacked",
      "Hacked",
      "2025-01-01",
      1,
      0
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("cancels an event successfully", () => {
    contract.setAuthorityContract("ST2AUTH");
    contract.createEvent(
      "Cancel Me",
      "Location",
      "2025-09-26",
      200,
      300,
      50,
      1000,
      "wellness",
      5,
      "Desc",
      "https://img.jpg",
      ["tag"]
    );
    const result = contract.cancelEvent(1);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const event = contract.getEvent(1);
    expect(event?.status).toBe(false);
  });

  it("rejects cancel after start", () => {
    contract.setAuthorityContract("ST2AUTH");
    contract.createEvent(
      "Late Cancel",
      "Location",
      "2025-09-26",
      105,
      300,
      50,
      1000,
      "wellness",
      5,
      "Desc",
      "https://img.jpg",
      ["tag"]
    );
    contract.blockHeight = 200;
    const result = contract.cancelEvent(1);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_UPDATE_NOT_ALLOWED);
  });

  it("returns correct event count", () => {
    contract.setAuthorityContract("ST2AUTH");
    contract.createEvent(
      "Event1",
      "Loc1",
      "2025-01-01",
      200,
      300,
      50,
      1000,
      "wellness",
      5,
      "D1",
      "img1",
      ["t1"]
    );
    contract.createEvent(
      "Event2",
      "Loc2",
      "2025-02-01",
      250,
      350,
      60,
      1200,
      "fitness",
      6,
      "D2",
      "img2",
      ["t2"]
    );
    const result = contract.getEventCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(3);
  });

  it("tracks events by organizer", () => {
    contract.setAuthorityContract("ST2AUTH");
    contract.createEvent(
      "My Event",
      "Loc",
      "2025-01-01",
      200,
      300,
      50,
      1000,
      "wellness",
      5,
      "D",
      "img",
      ["t"]
    );
    contract.caller = "ST3ORG";
    contract.createEvent(
      "Their Event",
      "Loc",
      "2025-02-01",
      250,
      350,
      60,
      1200,
      "fitness",
      6,
      "D",
      "img",
      ["t"]
    );
    const myEvents = contract.getEventsByOrganizer("ST1TEST");
    const theirEvents = contract.getEventsByOrganizer("ST3ORG");
    expect(myEvents).toEqual([1]);
    expect(theirEvents).toEqual([2]);
  });

  it("rejects max events exceeded", () => {
    contract.setAuthorityContract("ST2AUTH");
    contract.state.maxEvents = 1;
    contract.createEvent(
      "Event1",
      "Loc",
      "2025-01-01",
      200,
      300,
      50,
      1000,
      "wellness",
      5,
      "D",
      "img",
      ["t"]
    );
    const result = contract.createEvent(
      "Event2",
      "Loc",
      "2025-02-01",
      250,
      350,
      60,
      1200,
      "fitness",
      6,
      "D",
      "img",
      ["t"]
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_EVENTS_EXCEEDED);
  });
});
