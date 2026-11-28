import type { Notifier } from "@/core/ports";

/** Demo notifier: no SMS is sent; the code comes back so the UI can show it. */
export const demoNotifier: Notifier = {
  async sendOtp(phone, code) {
    if (typeof window === "undefined")
      console.info(`[otp] ${phone.slice(0, 2)}••••••${phone.slice(8)} → ${code}`);
    return { devCode: code };
  },
};
