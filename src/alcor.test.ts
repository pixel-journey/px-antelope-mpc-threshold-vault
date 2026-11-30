import { describe, expect, it } from "vitest";
import { buildAlcorAmmSwap, buildAlcorBookSwap } from "./alcor.js";
import { CHAINS } from "./digest.js";
import { buildUnsignedHandoff } from "./esr.js";

describe("Alcor unsigned swaps", () => {
  it("packs an AMM transfer whose memo carries the route and the floor", async () => {
    const actions = buildAlcorAmmSwap({
      from: "human.wam",
      quantity: "10.00000000 WAX",
      pools: ["12501", "12406"],
      recipient: "human.wam",
      minReceived: "39.7961 TLM@alien.worlds",
    });
    expect(actions[0]?.data.to).toBe("swap.alcor");
    expect(actions[0]?.data.memo).toBe(
      "swapexactin#12501,12406#human.wam#39.7961 TLM@alien.worlds#0",
    );
    const h = await buildUnsignedHandoff({
      chainId: CHAINS.waxMainnet,
      actions,
      summary: "Swap 10 WAX",
      allowMainnetHandoff: true,
    });
    expect(h.esrProtocol).toBe("wharfkit-4.0.2");
    expect(h.broadcastLocked).toBe(true);
    expect(h.warnings.some((w) => /min received/.test(w))).toBe(true);
  });

  it("packs a non-eosio.token input with the standard transfer ABI", async () => {
    const actions = buildAlcorAmmSwap({
      from: "human.wam",
      quantity: "10.0000 TLM",
      tokenContract: "alien.worlds",
      pools: ["12406"],
      recipient: "human.wam",
      minReceived: "1.00000000 WAX@eosio.token",
    });
    const h = await buildUnsignedHandoff({
      chainId: CHAINS.waxMainnet,
      actions,
      summary: "Swap TLM",
      allowMainnetHandoff: true,
    });
    expect(actions[0]?.account).toBe("alien.worlds");
    expect(h.esrProtocol).toBe("wharfkit-4.0.2");
  });

  it("packs a book swap with an open for the output token", async () => {
    const actions = buildAlcorBookSwap({
      from: "human.wam",
      quantity: "1111.00000000 WAX",
      marketId: "1",
      minOutRaw: "5033293",
      openSymbol: "6,USDT",
    });
    expect(actions.map((a) => `${a.account}::${a.name}`)).toEqual([
      "wrap.alcor::open",
      "eosio.token::transfer",
    ]);
    expect(actions[1]?.data.memo).toBe("swap#1#5033293");
    const h = await buildUnsignedHandoff({
      chainId: CHAINS.waxTestnet,
      actions,
      summary: "Book swap",
    });
    expect(h.esrProtocol).toBe("wharfkit-4.0.2");
    expect(h.warnings.some((w) => /RAM/.test(w))).toBe(true);
  });

  it("rejects a ticker-only floor and a non-numeric pool", () => {
    expect(() =>
      buildAlcorAmmSwap({
        from: "human.wam",
        quantity: "1.00000000 WAX",
        pools: ["12501"],
        recipient: "human.wam",
        minReceived: "1.0000 TLM",
      }),
    ).toThrow(/minReceived/);
    expect(() =>
      buildAlcorBookSwap({
        from: "human.wam",
        quantity: "1.00000000 WAX",
        marketId: "wax",
        minOutRaw: "1",
      }),
    ).toThrow(/marketId/);
  });
});
