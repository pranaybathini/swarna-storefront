import { simulatedHistory, simulatedSnapshot } from "@/core/domain/rates";
import type { MarketFeed } from "@/core/ports";

export const simulatedMarket: MarketFeed = {
  snapshot: simulatedSnapshot,
  history: simulatedHistory,
};
