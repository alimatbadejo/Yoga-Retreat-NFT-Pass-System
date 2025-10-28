import { describe, it, expect, beforeEach } from "vitest";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_LISTING_ID = 101;
const ERR_INVALID_PASS_ID = 102;
const ERR_INVALID_PRICE = 103;
const ERR_LISTING_NOT_FOUND = 104;
const ERR_LISTING_EXPIRED = 105;
const ERR_LISTING_NOT_ACTIVE = 106;
const ERR_INSUFFICIENT_FUNDS = 107;
const ERR_TRANSFER_FAILED = 108;
const ERR_ROYALTY_CALC_FAILED = 109;
const ERR_INVALID_ROYALTY_RATE = 110;
const ERR_INVALID_SELLER = 111;
const ERR_INVALID_BUYER = 112;
const ERR_LISTING_ALREADY_EXISTS = 113;
const ERR_MAX_LISTINGS_EXCEEDED = 114;
const ERR_INVALID_DURATION = 115;
const ERR_INVALID_STATUS = 116;
const ERR_UPDATE_NOT_ALLOWED = 117;
const ERR_INVALID_UPDATE_PARAM = 118;
const ERR_ROYALTY_TRANSFER_FAILED = 119;
const ERR_SELLER_FEE_FAILED = 120;

interface Listing {
  passId: number;
  seller: string;
  price: number;
  royaltyRate: number;
  royaltyReceiver: string;
  expiryBlock: number;
  status: boolean;
  timestamp: number;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class MarketplaceMock {
  state: {
    nextListingId: number;
    maxListings: number;
    platformFeeRate: number;
    platformFeeReceiver: string;
    authorityContract: string | null;
    listings: Map<number, Listing>;
    listingsBySeller: Map<string, number[]>;
    listingsByPass: Map<number, number>;
    passOwners: Map<number, string>;
  } = {
    nextListingId: 1,
    maxListings: 5000,
    platformFeeRate: 2,
    platformFeeReceiver: "ST1PLATFORM",
    authorityContract: null,
    listings: new Map(),
    listingsBySeller: new Map(),
    listingsByPass: new Map(),
    passOwners: new Map(),
  };
  blockHeight: number = 100;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string }> = [];
  balances: Map<string, number> = new Map([
    ["ST1TEST", 1000000],
    ["ST2BUYER", 1000000],
  ]);

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextListingId: 1,
      maxListings: 5000,
      platformFeeRate: 2,
      platformFeeReceiver: "ST1PLATFORM",
      authorityContract: null,
      listings: new Map(),
      listingsBySeller: new Map(),
      listingsByPass: new Map(),
      passOwners: new Map(),
    };
    this.blockHeight = 100;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
    this.balances = new Map([
      ["ST1TEST", 1000000],
      ["ST2BUYER", 1000000],
    ]);
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") {
      return { ok: false, value: ERR_INVALID_SELLER };
    }
    if (this.state.authorityContract !== null) {
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    }
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setMaxListings(newMax: number): Result<boolean> {
    if (newMax <= 0) return { ok: false, value: ERR_INVALID_UPDATE_PARAM };
    if (!this.state.authorityContract)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.maxListings = newMax;
    return { ok: true, value: true };
  }

  setPlatformFeeRate(newRate: number): Result<boolean> {
    if (newRate > 5) return { ok: false, value: ERR_INVALID_UPDATE_PARAM };
    if (!this.state.authorityContract)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.platformFeeRate = newRate;
    return { ok: true, value: true };
  }

  setPlatformFeeReceiver(newReceiver: string): Result<boolean> {
    if (newReceiver === "SP000000000000000000002Q6VF78")
      return { ok: false, value: ERR_INVALID_BUYER };
    if (!this.state.authorityContract)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.platformFeeReceiver = newReceiver;
    return { ok: true, value: true };
  }

  listPass(
    passId: number,
    price: number,
    durationBlocks: number,
    royaltyRate: number,
    royaltyReceiver: string
  ): Result<number> {
    if (this.state.nextListingId >= this.state.maxListings)
      return { ok: false, value: ERR_MAX_LISTINGS_EXCEEDED };
    const owner = this.state.passOwners.get(passId);
    if (!owner || owner !== this.caller)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (this.state.listingsByPass.has(passId))
      return { ok: false, value: ERR_LISTING_ALREADY_EXISTS };
    if (price <= 0) return { ok: false, value: ERR_INVALID_PRICE };
    if (durationBlocks <= 0 || durationBlocks > 10080)
      return { ok: false, value: ERR_INVALID_DURATION };
    if (royaltyRate > 10) return { ok: false, value: ERR_INVALID_ROYALTY_RATE };
    if (royaltyReceiver === "SP000000000000000000002Q6VF78")
      return { ok: false, value: ERR_INVALID_BUYER };

    const id = this.state.nextListingId;
    const listing: Listing = {
      passId,
      seller: this.caller,
      price,
      royaltyRate,
      royaltyReceiver,
      expiryBlock: this.blockHeight + durationBlocks,
      status: true,
      timestamp: this.blockHeight,
    };
    this.state.listings.set(id, listing);
    this.state.listingsByPass.set(passId, id);
    const sellerListings = this.state.listingsBySeller.get(this.caller) || [];
    sellerListings.push(id);
    this.state.listingsBySeller.set(this.caller, sellerListings);
    this.state.nextListingId++;
    return { ok: true, value: id };
  }

  getListing(id: number): Listing | null {
    return this.state.listings.get(id) || null;
  }

  getListingsBySeller(seller: string): number[] | null {
    return this.state.listingsBySeller.get(seller) || null;
  }

  getListingByPass(passId: number): number | null {
    return this.state.listingsByPass.get(passId) || null;
  }

  buyPass(listingId: number): Result<boolean> {
    const listing = this.state.listings.get(listingId);
    if (!listing) return { ok: false, value: ERR_LISTING_NOT_FOUND };
    if (!listing.status) return { ok: false, value: ERR_LISTING_NOT_ACTIVE };
    if (this.blockHeight >= listing.expiryBlock)
      return { ok: false, value: ERR_LISTING_EXPIRED };
    const buyerBalance = this.balances.get(this.caller) || 0;
    if (buyerBalance < listing.price)
      return { ok: false, value: ERR_INSUFFICIENT_FUNDS };

    const platformFee = Math.floor(
      (listing.price * this.state.platformFeeRate) / 100
    );
    const royaltyAmount = Math.floor(
      (listing.price * listing.royaltyRate) / 100
    );
    const sellerAmount = listing.price - platformFee - royaltyAmount;

    this.balances.set(this.caller, buyerBalance - listing.price);
    this.balances.set(
      this.state.platformFeeReceiver,
      (this.balances.get(this.state.platformFeeReceiver) || 0) + platformFee
    );
    this.balances.set(
      listing.royaltyReceiver,
      (this.balances.get(listing.royaltyReceiver) || 0) + royaltyAmount
    );
    this.balances.set(
      listing.seller,
      (this.balances.get(listing.seller) || 0) + sellerAmount
    );

    this.state.passOwners.set(listing.passId, this.caller);
    this.state.listings.set(listingId, {
      ...listing,
      status: false,
      timestamp: this.blockHeight,
    });
    this.state.listingsByPass.delete(listing.passId);

    this.stxTransfers.push(
      {
        amount: platformFee,
        from: this.caller,
        to: this.state.platformFeeReceiver,
      },
      { amount: royaltyAmount, from: this.caller, to: listing.royaltyReceiver },
      { amount: sellerAmount, from: this.caller, to: listing.seller }
    );

    return { ok: true, value: true };
  }

  cancelListing(listingId: number): Result<boolean> {
    const listing = this.state.listings.get(listingId);
    if (!listing) return { ok: false, value: ERR_LISTING_NOT_FOUND };
    if (listing.seller !== this.caller)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (!listing.status) return { ok: false, value: ERR_LISTING_NOT_ACTIVE };
    this.state.listings.set(listingId, {
      ...listing,
      status: false,
      timestamp: this.blockHeight,
    });
    this.state.listingsByPass.delete(listing.passId);
    return { ok: true, value: true };
  }

  updateListingPrice(listingId: number, newPrice: number): Result<boolean> {
    const listing = this.state.listings.get(listingId);
    if (!listing) return { ok: false, value: ERR_LISTING_NOT_FOUND };
    if (listing.seller !== this.caller)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (!listing.status) return { ok: false, value: ERR_LISTING_NOT_ACTIVE };
    if (newPrice <= 0) return { ok: false, value: ERR_INVALID_PRICE };
    this.state.listings.set(listingId, {
      ...listing,
      price: newPrice,
      timestamp: this.blockHeight,
    });
    return { ok: true, value: true };
  }

  getListingCount(): Result<number> {
    return { ok: true, value: this.state.nextListingId };
  }

  mockPassOwnership(passId: number, owner: string) {
    this.state.passOwners.set(passId, owner);
  }
}

describe("Marketplace", () => {
  let contract: MarketplaceMock;

  beforeEach(() => {
    contract = new MarketplaceMock();
    contract.reset();
    contract.mockPassOwnership(1, "ST1TEST");
    contract.mockPassOwnership(2, "ST1TEST");
  });

  it("lists a pass successfully", () => {
    const result = contract.listPass(1, 1000, 100, 5, "ST2ROYALTY");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(1);

    const listing = contract.getListing(1);
    expect(listing?.passId).toBe(1);
    expect(listing?.seller).toBe("ST1TEST");
    expect(listing?.price).toBe(1000);
    expect(listing?.royaltyRate).toBe(5);
    expect(listing?.royaltyReceiver).toBe("ST2ROYALTY");
    expect(listing?.status).toBe(true);
  });

  it("rejects listing if not owner", () => {
    contract.mockPassOwnership(1, "ST3OTHER");
    const result = contract.listPass(1, 1000, 100, 5, "ST2ROYALTY");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("rejects duplicate listing", () => {
    contract.listPass(1, 1000, 100, 5, "ST2ROYALTY");
    const result = contract.listPass(1, 1200, 100, 5, "ST2ROYALTY");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_LISTING_ALREADY_EXISTS);
  });

  it("buys a pass successfully", () => {
    contract.listPass(1, 1000, 100, 5, "ST2ROYALTY");
    contract.caller = "ST2BUYER";
    contract.blockHeight = 150;

    const result = contract.buyPass(1);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);

    const listing = contract.getListing(1);
    expect(listing?.status).toBe(false);
    expect(contract.state.passOwners.get(1)).toBe("ST2BUYER");

    expect(contract.stxTransfers).toContainEqual({
      amount: 20,
      from: "ST2BUYER",
      to: "ST1PLATFORM",
    });
    expect(contract.stxTransfers).toContainEqual({
      amount: 50,
      from: "ST2BUYER",
      to: "ST2ROYALTY",
    });
    expect(contract.stxTransfers).toContainEqual({
      amount: 930,
      from: "ST2BUYER",
      to: "ST1TEST",
    });
  });

  it("rejects buy if expired", () => {
    contract.listPass(1, 1000, 10, 5, "ST2ROYALTY");
    contract.caller = "ST2BUYER";
    contract.blockHeight = 200;

    const result = contract.buyPass(1);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_LISTING_EXPIRED);
  });

  it("cancels listing successfully", () => {
    contract.listPass(1, 1000, 100, 5, "ST2ROYALTY");
    const result = contract.cancelListing(1);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const listing = contract.getListing(1);
    expect(listing?.status).toBe(false);
  });

  it("updates listing price successfully", () => {
    contract.listPass(1, 1000, 100, 5, "ST2ROYALTY");
    const result = contract.updateListingPrice(1, 1500);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const listing = contract.getListing(1);
    expect(listing?.price).toBe(1500);
  });

  it("tracks listings by seller", () => {
    contract.listPass(1, 1000, 100, 5, "ST2ROYALTY");
    contract.listPass(2, 2000, 100, 5, "ST2ROYALTY");
    const listings = contract.getListingsBySeller("ST1TEST");
    expect(listings).toEqual([1, 2]);
  });

  it("returns correct listing count", () => {
    contract.listPass(1, 1000, 100, 5, "ST2ROYALTY");
    contract.listPass(2, 2000, 100, 5, "ST2ROYALTY");
    const result = contract.getListingCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(3);
  });

  it("rejects max listings exceeded", () => {
    contract.state.maxListings = 1;
    contract.listPass(1, 1000, 100, 5, "ST2ROYALTY");
    const result = contract.listPass(2, 2000, 100, 5, "ST2ROYALTY");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_LISTINGS_EXCEEDED);
  });
});
