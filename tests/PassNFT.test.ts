import { describe, it, expect, beforeEach } from "vitest";
import { ClarityValue, uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_EVENT_ID = 101;
const ERR_INVALID_RECIPIENT = 102;
const ERR_INVALID_METADATA = 103;
const ERR_INVALID_PERKS = 104;
const ERR_INVALID_PRICE = 105;
const ERR_PASS_ALREADY_EXISTS = 106;
const ERR_PASS_NOT_FOUND = 107;
const ERR_INVALID_TIMESTAMP = 108;
const ERR_AUTHORITY_NOT_VERIFIED = 109;
const ERR_INVALID_TIER = 110;
const ERR_INVALID_EXPIRY = 111;
const ERR_UPDATE_NOT_ALLOWED = 112;
const ERR_INVALID_UPDATE_PARAM = 113;
const ERR_MAX_PASSES_EXCEEDED = 114;
const ERR_INVALID_PASS_TYPE = 115;
const ERR_INVALID_ROYALTY_RATE = 116;
const ERR_INVALID_LOCATION = 117;
const ERR_INVALID_DATE = 118;
const ERR_INVALID_STATUS = 119;
const ERR_INVALID_OWNER = 120;
const ERR_TRANSFER_NOT_ALLOWED = 121;
const ERR_BURN_NOT_ALLOWED = 122;
const ERR_METADATA_ALREADY_SET = 123;
const ERR_INVALID_ROYALTY_RECEIVER = 124;
const ERR_INVALID_MAX_SUPPLY = 125;

interface PassMetadata {
  eventId: number;
  owner: string;
  metadata: string;
  perks: string;
  price: number;
  tier: string;
  expiry: number;
  timestamp: number;
  passType: string;
  location: string;
  date: string;
  status: boolean;
}

interface PassUpdate {
  updateMetadata: string;
  updatePerks: string;
  updatePrice: number;
  updateTimestamp: number;
  updater: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class PassNFTMock {
  state: {
    nextPassId: number;
    maxPasses: number;
    mintFee: number;
    authorityContract: string | null;
    royaltyRate: number;
    royaltyReceiver: string;
    passes: Map<number, PassMetadata>;
    passesByEvent: Map<number, number[]>;
    passUpdates: Map<number, PassUpdate>;
    owners: Map<number, string>;
  } = {
    nextPassId: 1,
    maxPasses: 10000,
    mintFee: 500,
    authorityContract: null,
    royaltyRate: 5,
    royaltyReceiver: "ST1TEST",
    passes: new Map(),
    passesByEvent: new Map(),
    passUpdates: new Map(),
    owners: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextPassId: 1,
      maxPasses: 10000,
      mintFee: 500,
      authorityContract: null,
      royaltyRate: 5,
      royaltyReceiver: "ST1TEST",
      passes: new Map(),
      passesByEvent: new Map(),
      passUpdates: new Map(),
      owners: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") {
      return { ok: false, value: ERR_INVALID_RECIPIENT };
    }
    if (this.state.authorityContract !== null) {
      return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };
    }
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setMaxPasses(newMax: number): Result<boolean> {
    if (newMax <= 0) return { ok: false, value: ERR_INVALID_MAX_SUPPLY };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };
    this.state.maxPasses = newMax;
    return { ok: true, value: true };
  }

  setMintFee(newFee: number): Result<boolean> {
    if (newFee < 0) return { ok: false, value: ERR_INVALID_UPDATE_PARAM };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };
    this.state.mintFee = newFee;
    return { ok: true, value: true };
  }

  setRoyaltyRate(newRate: number): Result<boolean> {
    if (newRate > 10) return { ok: false, value: ERR_INVALID_ROYALTY_RATE };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };
    this.state.royaltyRate = newRate;
    return { ok: true, value: true };
  }

  setRoyaltyReceiver(newReceiver: string): Result<boolean> {
    if (newReceiver === "SP000000000000000000002Q6VF78") return { ok: false, value: ERR_INVALID_RECIPIENT };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };
    this.state.royaltyReceiver = newReceiver;
    return { ok: true, value: true };
  }

  mintPass(
    eventId: number,
    recipient: string,
    metadata: string,
    perks: string,
    price: number,
    tier: string,
    expiry: number,
    passType: string,
    location: string,
    date: string
  ): Result<number> {
    if (this.state.nextPassId >= this.state.maxPasses) return { ok: false, value: ERR_MAX_PASSES_EXCEEDED };
    if (eventId <= 0) return { ok: false, value: ERR_INVALID_EVENT_ID };
    if (recipient === "SP000000000000000000002Q6VF78") return { ok: false, value: ERR_INVALID_RECIPIENT };
    if (!metadata || metadata.length > 256) return { ok: false, value: ERR_INVALID_METADATA };
    if (perks.length > 512) return { ok: false, value: ERR_INVALID_PERKS };
    if (price <= 0) return { ok: false, value: ERR_INVALID_PRICE };
    if (!["standard", "vip", "premium"].includes(tier)) return { ok: false, value: ERR_INVALID_TIER };
    if (expiry <= this.blockHeight) return { ok: false, value: ERR_INVALID_EXPIRY };
    if (!["single", "group", "virtual"].includes(passType)) return { ok: false, value: ERR_INVALID_PASS_TYPE };
    if (!location || location.length > 100) return { ok: false, value: ERR_INVALID_LOCATION };
    if (!date || date.length > 20) return { ok: false, value: ERR_INVALID_DATE };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };

    this.stxTransfers.push({ amount: this.state.mintFee, from: this.caller, to: this.state.authorityContract! });

    const id = this.state.nextPassId;
    const pass: PassMetadata = {
      eventId,
      owner: recipient,
      metadata,
      perks,
      price,
      tier,
      expiry,
      timestamp: this.blockHeight,
      passType,
      location,
      date,
      status: true,
    };
    this.state.passes.set(id, pass);
    this.state.owners.set(id, recipient);
    const eventPasses = this.state.passesByEvent.get(eventId) || [];
    eventPasses.push(id);
    this.state.passesByEvent.set(eventId, eventPasses);
    this.state.nextPassId++;
    return { ok: true, value: id };
  }

  getPass(id: number): PassMetadata | null {
    return this.state.passes.get(id) || null;
  }

  getPassOwner(id: number): string | null {
    return this.state.owners.get(id) || null;
  }

  transferPass(id: number, recipient: string): Result<boolean> {
    const owner = this.state.owners.get(id);
    if (!owner) return { ok: false, value: ERR_PASS_NOT_FOUND };
    if (this.caller !== owner) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (recipient === "SP000000000000000000002Q6VF78") return { ok: false, value: ERR_INVALID_RECIPIENT };
    const meta = this.state.passes.get(id)!;
    const royaltyAmount = Math.floor((meta.price * this.state.royaltyRate) / 100);
    this.stxTransfers.push({ amount: royaltyAmount, from: owner, to: this.state.royaltyReceiver });
    this.state.owners.set(id, recipient);
    this.state.passes.set(id, { ...meta, owner: recipient, timestamp: this.blockHeight });
    return { ok: true, value: true };
  }

  burnPass(id: number): Result<boolean> {
    const owner = this.state.owners.get(id);
    if (!owner) return { ok: false, value: ERR_PASS_NOT_FOUND };
    if (this.caller !== owner) return { ok: false, value: ERR_NOT_AUTHORIZED };
    const meta = this.state.passes.get(id)!;
    const eventId = meta.eventId;
    const eventPasses = this.state.passesByEvent.get(eventId) || [];
    this.state.passesByEvent.set(eventId, eventPasses.filter(p => p !== id));
    this.state.passes.set(id, { ...meta, status: false, owner: this.caller });
    this.state.owners.delete(id);
    return { ok: true, value: true };
  }

  updatePass(id: number, updateMetadata: string, updatePerks: string, updatePrice: number): Result<boolean> {
    const meta = this.state.passes.get(id);
    if (!meta) return { ok: false, value: ERR_PASS_NOT_FOUND };
    if (meta.owner !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (!updateMetadata || updateMetadata.length > 256) return { ok: false, value: ERR_INVALID_METADATA };
    if (updatePerks.length > 512) return { ok: false, value: ERR_INVALID_PERKS };
    if (updatePrice <= 0) return { ok: false, value: ERR_INVALID_PRICE };

    const updated: PassMetadata = {
      ...meta,
      metadata: updateMetadata,
      perks: updatePerks,
      price: updatePrice,
      timestamp: this.blockHeight,
    };
    this.state.passes.set(id, updated);
    this.state.passUpdates.set(id, {
      updateMetadata,
      updatePerks,
      updatePrice,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
    });
    return { ok: true, value: true };
  }

  getPassCount(): Result<number> {
    return { ok: true, value: this.state.nextPassId };
  }
}

describe("PassNFT", () => {
  let contract: PassNFTMock;

  beforeEach(() => {
    contract = new PassNFTMock();
    contract.reset();
  });

  it("mints a pass successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.mintPass(
      1,
      "ST3RECIP",
      "Yoga Retreat 2025",
      "Unlimited access",
      1000,
      "vip",
      10000,
      "single",
      "Mountain View",
      "2025-09-26"
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(1);

    const pass = contract.getPass(1);
    expect(pass?.eventId).toBe(1);
    expect(pass?.owner).toBe("ST3RECIP");
    expect(pass?.metadata).toBe("Yoga Retreat 2025");
    expect(pass?.perks).toBe("Unlimited access");
    expect(pass?.price).toBe(1000);
    expect(pass?.tier).toBe("vip");
    expect(pass?.expiry).toBe(10000);
    expect(pass?.passType).toBe("single");
    expect(pass?.location).toBe("Mountain View");
    expect(pass?.date).toBe("2025-09-26");
    expect(pass?.status).toBe(true);
    expect(contract.stxTransfers).toEqual([{ amount: 500, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects mint without authority contract", () => {
    const result = contract.mintPass(
      1,
      "ST3RECIP",
      "Yoga Retreat 2025",
      "Unlimited access",
      1000,
      "vip",
      10000,
      "single",
      "Mountain View",
      "2025-09-26"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_VERIFIED);
  });

  it("rejects invalid event id", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.mintPass(
      0,
      "ST3RECIP",
      "Yoga Retreat 2025",
      "Unlimited access",
      1000,
      "vip",
      10000,
      "single",
      "Mountain View",
      "2025-09-26"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_EVENT_ID);
  });

  it("transfers a pass successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.mintPass(
      1,
      "ST1TEST",
      "Yoga Retreat 2025",
      "Unlimited access",
      1000,
      "vip",
      10000,
      "single",
      "Mountain View",
      "2025-09-26"
    );
    const result = contract.transferPass(1, "ST4NEW");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.getPassOwner(1)).toBe("ST4NEW");
    expect(contract.stxTransfers.length).toBe(2);
    expect(contract.stxTransfers[1]).toEqual({ amount: 50, from: "ST1TEST", to: "ST1TEST" });
  });

  it("rejects transfer by non-owner", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.mintPass(
      1,
      "ST3RECIP",
      "Yoga Retreat 2025",
      "Unlimited access",
      1000,
      "vip",
      10000,
      "single",
      "Mountain View",
      "2025-09-26"
    );
    const result = contract.transferPass(1, "ST4NEW");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("burns a pass successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.mintPass(
      1,
      "ST1TEST",
      "Yoga Retreat 2025",
      "Unlimited access",
      1000,
      "vip",
      10000,
      "single",
      "Mountain View",
      "2025-09-26"
    );
    const result = contract.burnPass(1);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const pass = contract.getPass(1);
    expect(pass?.status).toBe(false);
    expect(contract.getPassOwner(1)).toBe(null);
  });

  it("rejects burn by non-owner", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.mintPass(
      1,
      "ST3RECIP",
      "Yoga Retreat 2025",
      "Unlimited access",
      1000,
      "vip",
      10000,
      "single",
      "Mountain View",
      "2025-09-26"
    );
    const result = contract.burnPass(1);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("updates a pass successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.mintPass(
      1,
      "ST1TEST",
      "Old Metadata",
      "Old Perks",
      1000,
      "vip",
      10000,
      "single",
      "Mountain View",
      "2025-09-26"
    );
    const result = contract.updatePass(1, "New Metadata", "New Perks", 2000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const pass = contract.getPass(1);
    expect(pass?.metadata).toBe("New Metadata");
    expect(pass?.perks).toBe("New Perks");
    expect(pass?.price).toBe(2000);
    const update = contract.state.passUpdates.get(1);
    expect(update?.updateMetadata).toBe("New Metadata");
    expect(update?.updatePerks).toBe("New Perks");
    expect(update?.updatePrice).toBe(2000);
    expect(update?.updater).toBe("ST1TEST");
  });

  it("rejects update by non-owner", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.mintPass(
      1,
      "ST3RECIP",
      "Yoga Retreat 2025",
      "Unlimited access",
      1000,
      "vip",
      10000,
      "single",
      "Mountain View",
      "2025-09-26"
    );
    const result = contract.updatePass(1, "New Metadata", "New Perks", 2000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("sets mint fee successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setMintFee(1000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.mintFee).toBe(1000);
  });

  it("rejects mint fee change without authority", () => {
    const result = contract.setMintFee(1000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_VERIFIED);
  });

  it("sets royalty rate successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setRoyaltyRate(8);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.royaltyRate).toBe(8);
  });

  it("rejects invalid royalty rate", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setRoyaltyRate(15);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_ROYALTY_RATE);
  });

  it("returns correct pass count", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.mintPass(
      1,
      "ST3RECIP",
      "Yoga Retreat 2025",
      "Unlimited access",
      1000,
      "vip",
      10000,
      "single",
      "Mountain View",
      "2025-09-26"
    );
    contract.mintPass(
      2,
      "ST4RECIP",
      "Yoga Retreat 2026",
      "Limited access",
      500,
      "standard",
      20000,
      "group",
      "Beach Side",
      "2026-09-26"
    );
    const result = contract.getPassCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(3);
  });

  it("rejects mint with max passes exceeded", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.state.maxPasses = 1;
    contract.mintPass(
      1,
      "ST3RECIP",
      "Yoga Retreat 2025",
      "Unlimited access",
      1000,
      "vip",
      10000,
      "single",
      "Mountain View",
      "2025-09-26"
    );
    const result = contract.mintPass(
      2,
      "ST4RECIP",
      "Yoga Retreat 2026",
      "Limited access",
      500,
      "standard",
      20000,
      "group",
      "Beach Side",
      "2026-09-26"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_PASSES_EXCEEDED);
  });

  it("sets authority contract successfully", () => {
    const result = contract.setAuthorityContract("ST2TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.authorityContract).toBe("ST2TEST");
  });

  it("rejects invalid authority contract", () => {
    const result = contract.setAuthorityContract("SP000000000000000000002Q6VF78");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_RECIPIENT);
  });
});