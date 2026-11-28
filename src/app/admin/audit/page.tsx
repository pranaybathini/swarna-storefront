import { Audit } from "@/features/admin/Panels";

export const instant = false;
export const metadata = { title: "Audit log" };

export default function Page() {
  return <Audit />;
}
