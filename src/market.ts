/**
 * Unsigned AtomicMarket direct-sale helpers.
 *
 * Buy order: pin terms, deposit, then spend.
 * List order: announce, then transfer the NFTs to the market with memo "sale".
 * Auction order: announce, then transfer the NFTs with memo "auction".
 * Does not sign or push. The human reviews the ESR.
 */

import type { UnsignedAction } from "./esr.js";

export type MarketPurchaseInput = {
  buyer: string;
  saleId: string;
  assetIds: string[];
  listingPrice: string;
  settlementSymbol: string;
  intendedDelphiMedian?: string;
  tokenContract?: string;
  depositQuantity: string;
  takerMarketplace?: string;
  marketContract?: string;
};

export type MarketListInput = {
  seller: string;
  assetIds: string[];
  listingPrice: string;
  settlementSymbol: string;
  makerMarketplace?: string;
  marketContract?: string;
  assetsContract?: string;
};

export function buildMarketPurchaseActions(input: MarketPurchaseInput): UnsignedAction[] {
  const market = input.marketContract ?? "atomicmarket";
  const token = input.tokenContract ?? "eosio.token";
  const median = input.intendedDelphiMedian ?? "0";
  const marketplace = input.takerMarketplace ?? "";
  if (!input.assetIds.length) throw new Error("market purchase needs asset ids to assert");

  return [
    {
      account: market,
      name: "assertsale",
      authorization: [{ actor: input.buyer, permission: "active" }],
      data: {
        sale_id: input.saleId,
        asset_ids_to_assert: input.assetIds,
        listing_price_to_assert: input.listingPrice,
        settlement_symbol_to_assert: input.settlementSymbol,
      },
    },
    {
      account: token,
      name: "transfer",
      authorization: [{ actor: input.buyer, permission: "active" }],
      data: {
        from: input.buyer,
        to: market,
        quantity: input.depositQuantity,
        memo: "deposit",
      },
    },
    {
      account: market,
      name: "purchasesale",
      authorization: [{ actor: input.buyer, permission: "active" }],
      data: {
        buyer: input.buyer,
        sale_id: input.saleId,
        intended_delphi_median: median,
        taker_marketplace: marketplace,
      },
    },
  ];
}

export function buildMarketListActions(input: MarketListInput): UnsignedAction[] {
  const market = input.marketContract ?? "atomicmarket";
  const assets = input.assetsContract ?? "atomicassets";
  if (!input.assetIds.length) throw new Error("market list needs asset ids");

  return [
    {
      account: market,
      name: "announcesale",
      authorization: [{ actor: input.seller, permission: "active" }],
      data: {
        seller: input.seller,
        asset_ids: input.assetIds,
        listing_price: input.listingPrice,
        settlement_symbol: input.settlementSymbol,
        maker_marketplace: input.makerMarketplace ?? "",
      },
    },
    {
      account: assets,
      name: "transfer",
      authorization: [{ actor: input.seller, permission: "active" }],
      data: {
        from: input.seller,
        to: market,
        asset_ids: input.assetIds,
        memo: "sale",
      },
    },
  ];
}

export type MarketAuctionInput = {
  seller: string;
  assetIds: string[];
  startingBid: string;
  /** Duration in seconds. */
  durationSec: number;
  makerMarketplace?: string;
  marketContract?: string;
  assetsContract?: string;
};

export function buildMarketAuctionActions(input: MarketAuctionInput): UnsignedAction[] {
  const market = input.marketContract ?? "atomicmarket";
  const assets = input.assetsContract ?? "atomicassets";
  if (!input.assetIds.length) throw new Error("market auction needs asset ids");
  if (!Number.isInteger(input.durationSec) || input.durationSec <= 0) {
    throw new Error("market auction duration must be a positive number of seconds");
  }

  return [
    {
      account: market,
      name: "announceauct",
      authorization: [{ actor: input.seller, permission: "active" }],
      data: {
        seller: input.seller,
        asset_ids: input.assetIds,
        starting_bid: input.startingBid,
        duration: input.durationSec,
        maker_marketplace: input.makerMarketplace ?? "",
      },
    },
    {
      account: assets,
      name: "transfer",
      authorization: [{ actor: input.seller, permission: "active" }],
      data: {
        from: input.seller,
        to: market,
        asset_ids: input.assetIds,
        memo: "auction",
      },
    },
  ];
}

export function buildCancelSaleAction(input: {
  seller: string;
  saleId: string;
  marketContract?: string;
}): UnsignedAction {
  return {
    account: input.marketContract ?? "atomicmarket",
    name: "cancelsale",
    authorization: [{ actor: input.seller, permission: "active" }],
    data: { sale_id: input.saleId },
  };
}

export function buildCancelAuctionAction(input: {
  seller: string;
  auctionId: string;
  marketContract?: string;
}): UnsignedAction {
  return {
    account: input.marketContract ?? "atomicmarket",
    name: "cancelauct",
    authorization: [{ actor: input.seller, permission: "active" }],
    data: { auction_id: input.auctionId },
  };
}

export function buildAuctionBidActions(input: {
  bidder: string;
  auctionId: string;
  bid: string;
  depositQuantity?: string;
  takerMarketplace?: string;
  tokenContract?: string;
  marketContract?: string;
}): UnsignedAction[] {
  const market = input.marketContract ?? "atomicmarket";
  const token = input.tokenContract ?? "eosio.token";
  return [
    {
      account: token,
      name: "transfer",
      authorization: [{ actor: input.bidder, permission: "active" }],
      data: {
        from: input.bidder,
        to: market,
        quantity: input.depositQuantity ?? input.bid,
        memo: "deposit",
      },
    },
    {
      account: market,
      name: "auctionbid",
      authorization: [{ actor: input.bidder, permission: "active" }],
      data: {
        bidder: input.bidder,
        auction_id: input.auctionId,
        bid: input.bid,
        taker_marketplace: input.takerMarketplace ?? "",
      },
    },
  ];
}

export function buildCreateBuyOfferActions(input: {
  buyer: string;
  recipient: string;
  price: string;
  assetIds: string[];
  memo?: string;
  depositQuantity?: string;
  makerMarketplace?: string;
  tokenContract?: string;
  marketContract?: string;
}): UnsignedAction[] {
  if (!input.assetIds.length) throw new Error("buy offer needs asset ids");
  const market = input.marketContract ?? "atomicmarket";
  const token = input.tokenContract ?? "eosio.token";
  return [
    {
      account: token,
      name: "transfer",
      authorization: [{ actor: input.buyer, permission: "active" }],
      data: {
        from: input.buyer,
        to: market,
        quantity: input.depositQuantity ?? input.price,
        memo: "deposit",
      },
    },
    {
      account: market,
      name: "createbuyo",
      authorization: [{ actor: input.buyer, permission: "active" }],
      data: {
        buyer: input.buyer,
        recipient: input.recipient,
        price: input.price,
        asset_ids: input.assetIds,
        memo: input.memo ?? "",
        maker_marketplace: input.makerMarketplace ?? "",
      },
    },
  ];
}

export function buildCancelBuyOfferAction(input: {
  buyer: string;
  buyOfferId: string;
  marketContract?: string;
}): UnsignedAction {
  return {
    account: input.marketContract ?? "atomicmarket",
    name: "cancelbuyo",
    authorization: [{ actor: input.buyer, permission: "active" }],
    data: { buyoffer_id: input.buyOfferId },
  };
}

export function buildTemplateBuyOfferActions(input: {
  buyer: string;
  price: string;
  collectionName: string;
  templateId: string;
  depositQuantity?: string;
  makerMarketplace?: string;
  tokenContract?: string;
  marketContract?: string;
}): UnsignedAction[] {
  const market = input.marketContract ?? "atomicmarket";
  const token = input.tokenContract ?? "eosio.token";
  return [
    {
      account: token,
      name: "transfer",
      authorization: [{ actor: input.buyer, permission: "active" }],
      data: {
        from: input.buyer,
        to: market,
        quantity: input.depositQuantity ?? input.price,
        memo: "deposit",
      },
    },
    {
      account: market,
      name: "createtbuyo",
      authorization: [{ actor: input.buyer, permission: "active" }],
      data: {
        buyer: input.buyer,
        price: input.price,
        collection_name: input.collectionName,
        template_id: input.templateId,
        maker_marketplace: input.makerMarketplace ?? "",
      },
    },
  ];
}

export function buildAcceptBuyOfferAction(input: {
  seller: string;
  buyOfferId: string;
  expectedAssetIds: string[];
  expectedPrice: string;
  takerMarketplace?: string;
  marketContract?: string;
}): UnsignedAction {
  if (!input.expectedAssetIds.length) throw new Error("accept buy offer needs asset ids to pin");
  return {
    account: input.marketContract ?? "atomicmarket",
    name: "acceptbuyo",
    authorization: [{ actor: input.seller, permission: "active" }],
    data: {
      buyoffer_id: input.buyOfferId,
      expected_asset_ids: input.expectedAssetIds,
      expected_price: input.expectedPrice,
      taker_marketplace: input.takerMarketplace ?? "",
    },
  };
}

export function buildDeclineBuyOfferAction(input: {
  recipient: string;
  buyOfferId: string;
  declineMemo?: string;
  marketContract?: string;
}): UnsignedAction {
  return {
    account: input.marketContract ?? "atomicmarket",
    name: "declinebuyo",
    authorization: [{ actor: input.recipient, permission: "active" }],
    data: {
      buyoffer_id: input.buyOfferId,
      decline_memo: input.declineMemo ?? "",
    },
  };
}

export function buildAssertAuctionAction(input: {
  actor: string;
  auctionId: string;
  assetIds: string[];
  marketContract?: string;
}): UnsignedAction {
  if (!input.assetIds.length) throw new Error("assert auction needs asset ids");
  return {
    account: input.marketContract ?? "atomicmarket",
    name: "assertauct",
    authorization: [{ actor: input.actor, permission: "active" }],
    data: {
      auction_id: input.auctionId,
      asset_ids_to_assert: input.assetIds,
    },
  };
}
