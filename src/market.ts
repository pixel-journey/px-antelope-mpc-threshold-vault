/**
 * Unsigned AtomicMarket direct-sale purchase.
 *
 * Order matches the AtomicHub builder: pin terms, deposit, then spend.
 * Does not sign or push. The human reviews the ESR.
 */

import type { UnsignedAction } from "./esr.js";

export type MarketPurchaseInput = {
  buyer: string;
  saleId: string;
  assetIds: string[];
  /** Listing price, e.g. "1.00000000 WAX". */
  listingPrice: string;
  /** Settlement symbol, e.g. "8,WAX". */
  settlementSymbol: string;
  /** "0" when the sale is already in its settlement token. */
  intendedDelphiMedian?: string;
  tokenContract?: string;
  /** Deposit quantity. Must equal the amount purchasesale will spend. */
  depositQuantity: string;
  takerMarketplace?: string;
  marketContract?: string;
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
