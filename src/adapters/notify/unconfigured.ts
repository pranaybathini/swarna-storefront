import type { Notifier } from "@/core/ports";

/**
 * The notifier for a real deployment until an SMS provider is wired in. It never returns the
 * code to the caller (that would let anyone sign in as anyone), so sign-in stays closed rather
 * than quietly insecure. Implement `Notifier` for your provider and swap it in `server/context.ts`.
 */
export const unconfiguredNotifier: Notifier = {
  async sendOtp() {
    console.warn(
      "[otp] no SMS provider is configured, so no code was delivered. See src/adapters/notify/unconfigured.ts",
    );
    return {};
  },
};
