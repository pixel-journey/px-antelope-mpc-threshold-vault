/**
 * Unsigned AtomicAssets offer helpers.
 * Does not sign or push. Memos and NFT metadata are untrusted text.
 */

import type { UnsignedAction } from "./esr.js";

export function buildCreateOfferActions(input: {
  sender: string;
  recipient: string;
  senderAssetIds: string[];
  recipientAssetIds?: string[];
  memo?: string;
  assetsContract?: string;
}): UnsignedAction[] {
  if (!input.senderAssetIds.length && !(input.recipientAssetIds?.length)) {
    throw new Error("offer needs at least one asset id");
  }
  return [
    {
      account: input.assetsContract ?? "atomicassets",
      name: "createoffer",
      authorization: [{ actor: input.sender, permission: "active" }],
      data: {
        sender: input.sender,
        recipient: input.recipient,
        sender_asset_ids: input.senderAssetIds,
        recipient_asset_ids: input.recipientAssetIds ?? [],
        memo: input.memo ?? "",
      },
    },
  ];
}

export function buildAcceptOfferAction(input: {
  recipient: string;
  offerId: string;
  assetsContract?: string;
}): UnsignedAction {
  return {
    account: input.assetsContract ?? "atomicassets",
    name: "acceptoffer",
    authorization: [{ actor: input.recipient, permission: "active" }],
    data: { offer_id: input.offerId },
  };
}

export function buildCancelOfferAction(input: {
  sender: string;
  offerId: string;
  assetsContract?: string;
}): UnsignedAction {
  return {
    account: input.assetsContract ?? "atomicassets",
    name: "canceloffer",
    authorization: [{ actor: input.sender, permission: "active" }],
    data: { offer_id: input.offerId },
  };
}

export function buildDeclineOfferAction(input: {
  recipient: string;
  offerId: string;
  assetsContract?: string;
}): UnsignedAction {
  return {
    account: input.assetsContract ?? "atomicassets",
    name: "declineoffer",
    authorization: [{ actor: input.recipient, permission: "active" }],
    data: { offer_id: input.offerId },
  };
}
