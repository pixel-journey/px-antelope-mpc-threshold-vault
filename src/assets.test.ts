import { describe, expect, it } from "vitest";
import {
  buildAcceptOfferAction,
  buildCancelOfferAction,
  buildCreateOfferActions,
  buildDeclineOfferAction,
} from "./assets.js";
import { CHAINS } from "./digest.js";
import { buildUnsignedHandoff } from "./esr.js";

describe("AtomicAssets offers", () => {
  it("packs create, accept, cancel, and decline as a real ESR", async () => {
    const actions = [
      ...buildCreateOfferActions({
        sender: "human.wam",
        recipient: "friend.wam",
        senderAssetIds: ["1099511627776"],
        memo: "trade",
      }),
      buildAcceptOfferAction({ recipient: "friend.wam", offerId: "4" }),
      buildCancelOfferAction({ sender: "human.wam", offerId: "4" }),
      buildDeclineOfferAction({ recipient: "friend.wam", offerId: "4" }),
    ];
    const h = await buildUnsignedHandoff({
      chainId: CHAINS.waxMainnet,
      actions,
      summary: "NFT offer",
      allowMainnetHandoff: true,
    });
    expect(h.esrProtocol).toBe("wharfkit-4.0.2");
    expect(h.broadcastLocked).toBe(true);
    expect(h.warnings.some((w) => /escrows/.test(w))).toBe(true);
    expect(h.warnings.some((w) => /both ways/.test(w))).toBe(true);
  });

  it("refuses an empty offer", () => {
    expect(() =>
      buildCreateOfferActions({
        sender: "human.wam",
        recipient: "friend.wam",
        senderAssetIds: [],
      }),
    ).toThrow(/asset id/);
  });
});
