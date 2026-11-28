import type { Metadata } from "next";
import { Account } from "@/features/account/Account";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default function AccountPage() {
  return <Account />;
}
