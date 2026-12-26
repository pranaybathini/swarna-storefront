import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminShell } from "@/features/admin/Shell";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Swarna admin" },
  robots: { index: false, follow: false },
};

/** The admin is per-visitor (who's signed in, which page), so it streams. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
