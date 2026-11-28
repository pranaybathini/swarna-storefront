import { DEFAULT_SETTINGS, type StoreSettings } from "../domain/settings";
import type { Ctx } from "../ports";

export async function getSettings(ctx: Ctx): Promise<StoreSettings> {
  return (await ctx.repos.settings.get()) ?? DEFAULT_SETTINGS;
}
