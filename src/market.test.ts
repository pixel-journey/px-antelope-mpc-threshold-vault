import { describe, expect, it } from "vitest";
import { CHAINS } from "./digest.js";
import { buildUnsignedHandoff, decodeTokenTransferChainId } from "./esr.js";
import { buildMarketListActions, buildMarketPurchaseActions } from "./market.js";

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
});
