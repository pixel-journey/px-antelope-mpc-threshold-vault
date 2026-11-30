/**
 * Unsigned Alcor swap transfers.
 *
 * The swap is a token transfer. The memo is the order.
 * Does not quote, sign, or push. A human checks min-received before signing.
 */

import type { UnsignedAction } from "./esr.js";

const NAME = /^[a-z1-5.]{1,12}$/;
const POOL = /^\d{1,12}$/;
const RAW = /^\d{1,20}$/;
const MIN_RECEIVED = /^\d+(\.\d+)? [A-Z]{1,7}@[a-z1-5.]{1,12}$/;
const QUANTITY = /^\d+\.\d+ [A-Z]{1,7}$/;
const SYMBOL = /^\d{1,2},[A-Z]{1,7}$/;

function requireName(value: string, label: string): void {
  if (!NAME.test(value)) throw new Error(`${label} is not an Antelope name`);
}

export function buildAlcorAmmSwap(input: {
  from: string;
  quantity: string;
  pools: string[];
  recipient: string;
  /** Example: "39.7961 TLM@alien.worlds" */
  minReceived: string;
  tokenContract?: string;
  swapContract?: string;
  flag?: "0" | "1";
}): UnsignedAction[] {
  requireName(input.from, "from");
  requireName(input.recipient, "recipient");
  if (!QUANTITY.test(input.quantity)) throw new Error("quantity must look like 1.00000000 WAX");
  if (!input.pools.length || input.pools.length > 3 || !input.pools.every((p) => POOL.test(p))) {
    throw new Error("pools must be 1 to 3 numeric pool ids");
  }
  if (!MIN_RECEIVED.test(input.minReceived)) {
    throw new Error("minReceived must look like 1.0000 TLM@alien.worlds");
  }
  const memo = `swapexactin#${input.pools.join(",")}#${input.recipient}#${input.minReceived}#${input.flag ?? "0"}`;
  return [
    {
      account: input.tokenContract ?? "eosio.token",
      name: "transfer",
      authorization: [{ actor: input.from, permission: "active" }],
      data: {
        from: input.from,
        to: input.swapContract ?? "swap.alcor",
        quantity: input.quantity,
        memo,
      },
    },
  ];
}

export function buildAlcorBookSwap(input: {
  from: string;
  quantity: string;
  marketId: string;
  /** Output minimum in raw integer units, no decimal point. */
  minOutRaw: string;
  recipient?: string;
  tokenContract?: string;
  bookContract?: string;
  /** When set, prepend wrap.alcor::open for that output symbol. */
  openSymbol?: string;
  wrapContract?: string;
}): UnsignedAction[] {
  requireName(input.from, "from");
  if (input.recipient) requireName(input.recipient, "recipient");
  if (!QUANTITY.test(input.quantity)) throw new Error("quantity must look like 1.00000000 WAX");
  if (!POOL.test(input.marketId)) throw new Error("marketId must be numeric");
  if (!RAW.test(input.minOutRaw)) throw new Error("minOutRaw must be an integer string");
  if (input.openSymbol && !SYMBOL.test(input.openSymbol)) {
    throw new Error("openSymbol must look like 6,USDT");
  }

  const memo = input.recipient
    ? `swap#${input.marketId}#${input.minOutRaw}#${input.recipient}`
    : `swap#${input.marketId}#${input.minOutRaw}`;
  const book = input.bookContract ?? "book.alcor";
  const transfer: UnsignedAction = {
    account: input.tokenContract ?? "eosio.token",
    name: "transfer",
    authorization: [{ actor: input.from, permission: "active" }],
    data: { from: input.from, to: book, quantity: input.quantity, memo },
  };
  if (!input.openSymbol) return [transfer];
  return [
    {
      account: input.wrapContract ?? "wrap.alcor",
      name: "open",
      authorization: [{ actor: input.from, permission: "active" }],
      data: {
        owner: input.recipient ?? input.from,
        symbol: input.openSymbol,
        ram_payer: input.from,
      },
    },
    transfer,
  ];
}
