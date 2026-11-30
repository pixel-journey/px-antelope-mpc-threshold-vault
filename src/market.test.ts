import { describe, expect, it } from "vitest";
import { CHAINS } from "./digest.js";
import { buildUnsignedHandoff, decodeTokenTransferChainId } from "./esr.js";
import {
  buildAuctionBidActions,
  buildAcceptBuyOfferAction,
  buildCancelAuctionAction,
  buildCancelBuyOfferAction,
  buildCancelSaleAction,
  buildCreateBuyOfferActions,
  buildDeclineBuyOfferAction,
  buildMarketAuctionActions,
  buildTemplateBuyOfferActions,
  buildMarketListActions,
  buildMarketPurchaseActions,
} from "./market.js";

describe("AtomicMarket purchase handoff", () => {
  it("builds assert, deposit, purchase and packs a real ESR", async () => {
    const actions = buildMarketPurchaseActions({
      buyer: "human.wam",
      saleId: "42",
      assetIds: ["1099511627776"],
      listingPrice: "1.00000000 WAX",
      settlementSymbol: "8,WAX",
      depositQuantity: "1.00000000 WAX",
    });
    expect(actions.map((a) => `${a.account}::${a.name}`)).toEqual([
      "atomicmarket::assertsale",
      "eosio.token::transfer",
      "atomicmarket::purchasesale",
    ]);
    expect(actions[1]?.data.memo).toBe("deposit");
    expect(actions[1]?.data.to).toBe("atomicmarket");

    const h = await buildUnsignedHandoff({
      chainId: CHAINS.waxMainnet,
      actions,
      summary: "Buy sale 42",
      allowMainnetHandoff: true,
    });
    expect(h.esrProtocol).toBe("wharfkit-4.0.2");
    expect(h.broadcastLocked).toBe(true);
    expect(h.warnings.some((w) => /deposited balance/.test(w))).toBe(true);
    expect(await decodeTokenTransferChainId(h.esrUri)).toBe(CHAINS.waxMainnet);
  });

  it("refuses a purchase with no assets to pin", () => {
    expect(() =>
      buildMarketPurchaseActions({
        buyer: "human.wam",
        saleId: "1",
        assetIds: [],
        listingPrice: "1.00000000 WAX",
        settlementSymbol: "8,WAX",
        depositQuantity: "1.00000000 WAX",
      }),
    ).toThrow(/asset ids/);
  });

  it("refuses a list with no assets", () => {
    expect(() =>
      buildMarketListActions({
        seller: "human.wam",
        assetIds: [],
        listingPrice: "1.00000000 WAX",
        settlementSymbol: "8,WAX",
      }),
    ).toThrow(/asset ids/);
  });

  it("announces a sale and transfers the NFTs with memo sale", async () => {
    const actions = buildMarketListActions({
      seller: "human.wam",
      assetIds: ["1099511627776"],
      listingPrice: "2.00000000 WAX",
      settlementSymbol: "8,WAX",
    });
    expect(actions.map((a) => `${a.account}::${a.name}`)).toEqual([
      "atomicmarket::announcesale",
      "atomicassets::transfer",
    ]);
    expect(actions[1]?.data.memo).toBe("sale");
    const h = await buildUnsignedHandoff({
      chainId: CHAINS.waxMainnet,
      actions,
      summary: "List one NFT",
      allowMainnetHandoff: true,
    });
    expect(h.esrProtocol).toBe("wharfkit-4.0.2");
    expect(h.warnings.some((w) => /memo sale/.test(w))).toBe(true);
    expect(await decodeTokenTransferChainId(h.esrUri)).toBe(CHAINS.waxMainnet);
  });

  it("announces an auction with memo auction and can cancel sale or auction", async () => {
    const actions = buildMarketAuctionActions({
      seller: "human.wam",
      assetIds: ["1099511627776"],
      startingBid: "1.00000000 WAX",
      durationSec: 3600,
    });
    expect(actions.map((a) => `${a.account}::${a.name}`)).toEqual([
      "atomicmarket::announceauct",
      "atomicassets::transfer",
    ]);
    expect(actions[1]?.data.memo).toBe("auction");
    const listed = await buildUnsignedHandoff({
      chainId: CHAINS.waxTestnet,
      actions,
      summary: "Auction one NFT",
    });
    expect(listed.esrProtocol).toBe("wharfkit-4.0.2");
    expect(listed.warnings.some((w) => /memo auction/.test(w))).toBe(true);

    const cancel = await buildUnsignedHandoff({
      chainId: CHAINS.waxTestnet,
      actions: [
        buildCancelSaleAction({ seller: "human.wam", saleId: "42" }),
        buildCancelAuctionAction({ seller: "human.wam", auctionId: "7" }),
      ],
      summary: "Cancel listings",
    });
    expect(cancel.esrProtocol).toBe("wharfkit-4.0.2");
  });

  it("refuses a non-positive auction duration", () => {
    expect(() =>
      buildMarketAuctionActions({
        seller: "human.wam",
        assetIds: ["1"],
        startingBid: "1.00000000 WAX",
        durationSec: 0,
      }),
    ).toThrow(/duration/);
  });

  it("deposits then bids, and deposits then creates a buy offer", async () => {
    const bid = buildAuctionBidActions({
      bidder: "human.wam",
      auctionId: "7",
      bid: "3.00000000 WAX",
    });
    expect(bid.map((a) => a.name)).toEqual(["transfer", "auctionbid"]);
    expect(bid[0]?.data.memo).toBe("deposit");

    const offer = buildCreateBuyOfferActions({
      buyer: "human.wam",
      recipient: "human.wam",
      price: "4.00000000 WAX",
      assetIds: ["1099511627776"],
    });
    const packed = await buildUnsignedHandoff({
      chainId: CHAINS.waxMainnet,
      actions: [...bid, ...offer, buildCancelBuyOfferAction({ buyer: "human.wam", buyOfferId: "9" })],
      summary: "Bid and offer",
      allowMainnetHandoff: true,
    });
    expect(packed.esrProtocol).toBe("wharfkit-4.0.2");
    expect(packed.broadcastLocked).toBe(true);
    expect(packed.warnings.some((w) => /deposited balance/.test(w))).toBe(true);
  });

  it("packs a template buy offer and an accept that pins the assets", async () => {
    const offer = buildTemplateBuyOfferActions({
      buyer: "human.wam",
      price: "5.00000000 WAX",
      collectionName: "pixeljourney",
      templateId: "123",
    });
    expect(offer.map((a) => a.name)).toEqual(["transfer", "createtbuyo"]);
    const accept = buildAcceptBuyOfferAction({
      seller: "seller.wam",
      buyOfferId: "11",
      expectedAssetIds: ["1099511627776"],
      expectedPrice: "5.00000000 WAX",
    });
    const decline = buildDeclineBuyOfferAction({
      recipient: "seller.wam",
      buyOfferId: "11",
      declineMemo: "no",
    });
    const packed = await buildUnsignedHandoff({
      chainId: CHAINS.waxTestnet,
      actions: [...offer, accept, decline],
      summary: "Template offer",
    });
    expect(packed.esrProtocol).toBe("wharfkit-4.0.2");
    expect(packed.warnings.some((w) => /expected_price/.test(w))).toBe(true);
  });
});
