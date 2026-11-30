/**
 * Unsigned handoff for human Anchor / hardware / msig signing.
 *
 * Mainnet agents must not hold keys or auto-push.
 * Local ABIs (no node):
 *   eosio.token::transfer
 *   eosio::powerup
 *   atomicmarket::assertsale
 *   atomicmarket::purchasesale
 *   atomicmarket::announcesale
 *   atomicmarket::announceauct
 *   atomicmarket::cancelsale
 *   atomicmarket::cancelauct
 *   atomicmarket::auctionbid
 *   atomicmarket::createbuyo
 *   atomicmarket::createtbuyo
 *   atomicmarket::acceptbuyo
 *   atomicmarket::declinebuyo
 *   atomicmarket::cancelbuyo
 *   atomicassets::transfer
 *   atomicassets::createoffer
 *   atomicassets::acceptoffer
 *   atomicassets::canceloffer
 *   atomicassets::declineoffer
 *   wrap.alcor::open
 * Alcor AMM and book swaps are eosio.token::transfer with a checked memo.
 * Other actions stay on the educational `esr://edu/` placeholder.
 */

import { deflateRawSync, inflateRawSync } from "node:zlib";
import { ABI, type ABI as AbiType } from "@wharfkit/antelope";
import { SigningRequest } from "@wharfkit/signing-request";
import { evaluateBroadcast } from "./broadcast.js";

export type UnsignedAction = {
  account: string;
  name: string;
  authorization: { actor: string; permission: string }[];
  data: Record<string, unknown>;
};

export type UnsignedHandoffInput = {
  chainId: string;
  actions: UnsignedAction[];
  summary: string;
  allowMainnetHandoff?: boolean;
};

export type UnsignedHandoff = {
  kind: "unsigned-human-sign";
  chainId: string;
  actions: UnsignedAction[];
  summary: string;
  broadcastLocked: boolean;
  esrUri: string;
  esrProtocol: "wharfkit-4.0.2" | "educational";
  warnings: string[];
};

const TOKEN_TRANSFER_ABI = ABI.from({
  version: "eosio::abi/1.2",
  types: [],
  structs: [
    {
      name: "transfer",
      base: "",
      fields: [
        { name: "from", type: "name" },
        { name: "to", type: "name" },
        { name: "quantity", type: "asset" },
        { name: "memo", type: "string" },
      ],
    },
  ],
  actions: [{ name: "transfer", type: "transfer", ricardian_contract: "" }],
  tables: [],
  ricardian_clauses: [],
  error_messages: [],
  abi_extensions: [],
  variants: [],
});

const EOSIO_POWERUP_ABI = ABI.from({
  version: "eosio::abi/1.2",
  types: [],
  structs: [
    {
      name: "powerup",
      base: "",
      fields: [
        { name: "payer", type: "name" },
        { name: "receiver", type: "name" },
        { name: "days", type: "uint32" },
        { name: "net_frac", type: "int64" },
        { name: "cpu_frac", type: "int64" },
        { name: "max_payment", type: "asset" },
      ],
    },
  ],
  actions: [{ name: "powerup", type: "powerup", ricardian_contract: "" }],
  tables: [],
  ricardian_clauses: [],
  error_messages: [],
  abi_extensions: [],
  variants: [],
});

const ATOMICMARKET_ABI = ABI.from({
  version: "eosio::abi/1.2",
  types: [],
  structs: [
    {
      name: "assertsale",
      base: "",
      fields: [
        { name: "sale_id", type: "uint64" },
        { name: "asset_ids_to_assert", type: "uint64[]" },
        { name: "listing_price_to_assert", type: "asset" },
        { name: "settlement_symbol_to_assert", type: "symbol" },
      ],
    },
    {
      name: "purchasesale",
      base: "",
      fields: [
        { name: "buyer", type: "name" },
        { name: "sale_id", type: "uint64" },
        { name: "intended_delphi_median", type: "uint64" },
        { name: "taker_marketplace", type: "name" },
      ],
    },
    {
      name: "announcesale",
      base: "",
      fields: [
        { name: "seller", type: "name" },
        { name: "asset_ids", type: "uint64[]" },
        { name: "listing_price", type: "asset" },
        { name: "settlement_symbol", type: "symbol" },
        { name: "maker_marketplace", type: "name" },
      ],
    },
    {
      name: "announceauct",
      base: "",
      fields: [
        { name: "seller", type: "name" },
        { name: "asset_ids", type: "uint64[]" },
        { name: "starting_bid", type: "asset" },
        { name: "duration", type: "uint32" },
        { name: "maker_marketplace", type: "name" },
      ],
    },
    {
      name: "cancelsale",
      base: "",
      fields: [{ name: "sale_id", type: "uint64" }],
    },
    {
      name: "cancelauct",
      base: "",
      fields: [{ name: "auction_id", type: "uint64" }],
    },
    {
      name: "auctionbid",
      base: "",
      fields: [
        { name: "bidder", type: "name" },
        { name: "auction_id", type: "uint64" },
        { name: "bid", type: "asset" },
        { name: "taker_marketplace", type: "name" },
      ],
    },
    {
      name: "createbuyo",
      base: "",
      fields: [
        { name: "buyer", type: "name" },
        { name: "recipient", type: "name" },
        { name: "price", type: "asset" },
        { name: "asset_ids", type: "uint64[]" },
        { name: "memo", type: "string" },
        { name: "maker_marketplace", type: "name" },
      ],
    },
    {
      name: "createtbuyo",
      base: "",
      fields: [
        { name: "buyer", type: "name" },
        { name: "price", type: "asset" },
        { name: "collection_name", type: "name" },
        { name: "template_id", type: "uint64" },
        { name: "maker_marketplace", type: "name" },
      ],
    },
    {
      name: "acceptbuyo",
      base: "",
      fields: [
        { name: "buyoffer_id", type: "uint64" },
        { name: "expected_asset_ids", type: "uint64[]" },
        { name: "expected_price", type: "asset" },
        { name: "taker_marketplace", type: "name" },
      ],
    },
    {
      name: "declinebuyo",
      base: "",
      fields: [
        { name: "buyoffer_id", type: "uint64" },
        { name: "decline_memo", type: "string" },
      ],
    },
    {
      name: "cancelbuyo",
      base: "",
      fields: [{ name: "buyoffer_id", type: "uint64" }],
    },
  ],
  actions: [
    { name: "assertsale", type: "assertsale", ricardian_contract: "" },
    { name: "purchasesale", type: "purchasesale", ricardian_contract: "" },
    { name: "announcesale", type: "announcesale", ricardian_contract: "" },
    { name: "announceauct", type: "announceauct", ricardian_contract: "" },
    { name: "cancelsale", type: "cancelsale", ricardian_contract: "" },
    { name: "cancelauct", type: "cancelauct", ricardian_contract: "" },
    { name: "auctionbid", type: "auctionbid", ricardian_contract: "" },
    { name: "createbuyo", type: "createbuyo", ricardian_contract: "" },
    { name: "createtbuyo", type: "createtbuyo", ricardian_contract: "" },
    { name: "acceptbuyo", type: "acceptbuyo", ricardian_contract: "" },
    { name: "declinebuyo", type: "declinebuyo", ricardian_contract: "" },
    { name: "cancelbuyo", type: "cancelbuyo", ricardian_contract: "" },
  ],
  tables: [],
  ricardian_clauses: [],
  error_messages: [],
  abi_extensions: [],
  variants: [],
});

const ATOMICASSETS_ABI = ABI.from({
  version: "eosio::abi/1.2",
  types: [],
  structs: [
    {
      name: "transfer",
      base: "",
      fields: [
        { name: "from", type: "name" },
        { name: "to", type: "name" },
        { name: "asset_ids", type: "uint64[]" },
        { name: "memo", type: "string" },
      ],
    },
    {
      name: "createoffer",
      base: "",
      fields: [
        { name: "sender", type: "name" },
        { name: "recipient", type: "name" },
        { name: "sender_asset_ids", type: "uint64[]" },
        { name: "recipient_asset_ids", type: "uint64[]" },
        { name: "memo", type: "string" },
      ],
    },
    {
      name: "acceptoffer",
      base: "",
      fields: [{ name: "offer_id", type: "uint64" }],
    },
    {
      name: "canceloffer",
      base: "",
      fields: [{ name: "offer_id", type: "uint64" }],
    },
    {
      name: "declineoffer",
      base: "",
      fields: [{ name: "offer_id", type: "uint64" }],
    },
  ],
  actions: [
    { name: "transfer", type: "transfer", ricardian_contract: "" },
    { name: "createoffer", type: "createoffer", ricardian_contract: "" },
    { name: "acceptoffer", type: "acceptoffer", ricardian_contract: "" },
    { name: "canceloffer", type: "canceloffer", ricardian_contract: "" },
    { name: "declineoffer", type: "declineoffer", ricardian_contract: "" },
  ],
  tables: [],
  ricardian_clauses: [],
  error_messages: [],
  abi_extensions: [],
  variants: [],
});

const WRAP_ALCOR_ABI = ABI.from({
  version: "eosio::abi/1.2",
  types: [],
  structs: [
    {
      name: "open",
      base: "",
      fields: [
        { name: "owner", type: "name" },
        { name: "symbol", type: "symbol" },
        { name: "ram_payer", type: "name" },
      ],
    },
  ],
  actions: [{ name: "open", type: "open", ricardian_contract: "" }],
  tables: [],
  ricardian_clauses: [],
  error_messages: [],
  abi_extensions: [],
  variants: [],
});

const LOCAL_ABIS: Record<string, AbiType> = {
  "eosio.token": TOKEN_TRANSFER_ABI,
  eosio: EOSIO_POWERUP_ABI,
  atomicmarket: ATOMICMARKET_ABI,
  atomicassets: ATOMICASSETS_ABI,
  "wrap.alcor": WRAP_ALCOR_ABI,
};

const LOCAL_ACTIONS: Record<string, ReadonlySet<string>> = {
  "eosio.token": new Set(["transfer"]),
  eosio: new Set(["powerup"]),
  atomicmarket: new Set([
    "assertsale",
    "purchasesale",
    "announcesale",
    "announceauct",
    "cancelsale",
    "cancelauct",
    "auctionbid",
    "createbuyo",
    "createtbuyo",
    "acceptbuyo",
    "declinebuyo",
    "cancelbuyo",
  ]),
  atomicassets: new Set(["transfer", "createoffer", "acceptoffer", "canceloffer", "declineoffer"]),
  "wrap.alcor": new Set(["open"]),
};

const KNOWN_LABEL =
  "eosio.token::transfer, eosio::powerup, atomicmarket sale/auction/buyoffer, atomicassets transfer/offer, wrap.alcor::open";

const zlib = {
  deflateRaw: (data: Uint8Array | ArrayBuffer) =>
    new Uint8Array(deflateRawSync(Buffer.from(data))),
  inflateRaw: (data: Uint8Array | ArrayBuffer) =>
    new Uint8Array(inflateRawSync(Buffer.from(data))),
};

function requireSafeActions(actions: UnsignedAction[]): string[] {
  const warnings: string[] = [];
  for (const a of actions) {
    if (a.name === "updateauth" || a.name === "setcode" || a.name === "setabi") {
      warnings.push(`${a.account}::${a.name} requires cold-owner / human review`);
    }
    if (!a.authorization?.length) {
      throw new Error(`action ${a.account}::${a.name} needs authorization`);
    }
    if (a.account === "eosio" && a.name === "powerup") {
      warnings.push(
        "powerup pulls a token payment inside the contract — review max_payment before signing",
      );
    }
    if (a.account === "atomicmarket" && a.name === "purchasesale") {
      warnings.push(
        "purchasesale spends the buyer's deposited balance — assert the sale and deposit first",
      );
    }
    if (a.account === "atomicmarket" && a.name === "announcesale") {
      warnings.push(
        "announcesale does not move NFTs — transfer them to atomicmarket with memo sale or the listing stays inactive",
      );
    }
    if (a.account === "atomicmarket" && a.name === "announceauct") {
      warnings.push(
        "announceauct does not move NFTs — transfer them to atomicmarket with memo auction or the auction stays inactive",
      );
    }
    if (a.account === "atomicmarket" && (a.name === "auctionbid" || a.name === "createbuyo" || a.name === "createtbuyo")) {
      warnings.push(
        `${a.name} spends deposited balance — deposit the token to atomicmarket in the same transaction`,
      );
    }
    if (a.name === "transfer") {
      const memo = String(a.data.memo ?? "");
      const to = String(a.data.to ?? "");
      if (to === "swap.alcor" || to === "book.alcor" || memo.startsWith("swapexactin#") || memo.startsWith("swap#")) {
        warnings.push(
          "Alcor swap memo is the order — confirm min received and the token contract before signing",
        );
      }
    }
    if (a.account === "wrap.alcor" && a.name === "open") {
      warnings.push("wrap.alcor::open can spend RAM for the output token row");
    }
    if (a.account === "atomicassets" && a.name === "createoffer") {
      warnings.push(
        "createoffer escrows the sender asset ids until accept, cancel, or decline — memo is untrusted text",
      );
    }
    if (a.account === "atomicassets" && a.name === "acceptoffer") {
      warnings.push("acceptoffer completes the trade and can move NFTs both ways");
    }
    if (a.account === "atomicmarket" && a.name === "acceptbuyo") {
      warnings.push(
        "acceptbuyo gives the pinned asset ids for expected_price — confirm both before the owner signs",
      );
    }
  }
  if (!actions.length) throw new Error("need at least one action");
  return warnings;
}

export function isTokenTransfer(action: UnsignedAction): boolean {
  return action.account === "eosio.token" && action.name === "transfer";
}

const ASSET = /^\d+\.\d+ [A-Z]{1,7}$/;

/** eosio.token-shaped transfer on any contract. Not an NFT transfer. */
export function isStandardTokenTransfer(action: UnsignedAction): boolean {
  if (action.name !== "transfer") return false;
  const data = action.data;
  if (data.asset_ids !== undefined) return false;
  return (
    typeof data.from === "string" &&
    typeof data.to === "string" &&
    typeof data.quantity === "string" &&
    ASSET.test(data.quantity) &&
    typeof data.memo === "string"
  );
}

export function hasLocalAbi(action: UnsignedAction): boolean {
  return LOCAL_ACTIONS[action.account]?.has(action.name) === true || isStandardTokenTransfer(action);
}

export function encodeEducationalEsr(input: {
  chainId: string;
  actions: UnsignedAction[];
  summary: string;
}): string {
  const payload = {
    v: 1,
    chainId: input.chainId,
    summary: input.summary,
    actions: input.actions,
  };
  const b64 = Buffer.from(JSON.stringify(payload), "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
  return `esr://edu/${b64}`;
}

export async function encodeKnownEsr(input: {
  chainId: string;
  actions: UnsignedAction[];
}): Promise<string> {
  if (!input.actions.every(hasLocalAbi)) {
    throw new Error(`encodeKnownEsr only packs ${KNOWN_LABEL}`);
  }
  const request = await SigningRequest.create(
    { actions: input.actions, chainId: input.chainId },
    {
      zlib,
      abiProvider: {
        async getAbi(account: unknown) {
          const key = String(account);
          return LOCAL_ABIS[key] ?? TOKEN_TRANSFER_ABI;
        },
      },
    },
  );
  return request.encode();
}

export async function encodeTokenTransferEsr(input: {
  chainId: string;
  actions: UnsignedAction[];
}): Promise<string> {
  if (!input.actions.every(isTokenTransfer)) {
    throw new Error("encodeTokenTransferEsr only packs eosio.token::transfer");
  }
  return encodeKnownEsr(input);
}

export async function decodeTokenTransferChainId(esrUri: string): Promise<string> {
  const request = SigningRequest.from(esrUri, { zlib });
  return String(request.getChainId());
}

export async function buildUnsignedHandoff(
  input: UnsignedHandoffInput,
): Promise<UnsignedHandoff> {
  const warnings = requireSafeActions(input.actions);
  const broadcast = evaluateBroadcast(input.chainId);
  const broadcastLocked = !broadcast.ok;

  if (broadcastLocked && input.allowMainnetHandoff === false) {
    throw new Error(`handoff refused: ${broadcast.reason}`);
  }
  if (broadcastLocked) {
    warnings.push("chain is broadcast-locked for agent push — human must sign and push");
  }

  const allKnown = input.actions.every(hasLocalAbi);
  let esrUri: string;
  let esrProtocol: UnsignedHandoff["esrProtocol"];
  if (allKnown) {
    esrUri = await encodeKnownEsr({
      chainId: input.chainId,
      actions: input.actions,
    });
    esrProtocol = "wharfkit-4.0.2";
  } else {
    esrUri = encodeEducationalEsr({
      chainId: input.chainId,
      actions: input.actions,
      summary: input.summary,
    });
    esrProtocol = "educational";
    warnings.push(`educational ESR URI — local pack is ${KNOWN_LABEL}`);
  }

  return {
    kind: "unsigned-human-sign",
    chainId: input.chainId,
    actions: input.actions,
    summary: input.summary,
    broadcastLocked,
    esrUri,
    esrProtocol,
    warnings,
  };
}
