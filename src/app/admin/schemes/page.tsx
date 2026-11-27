import { SchemesAdmin } from "@/features/admin/Panels";

export const instant = false;
export const metadata = { title: "Schemes" };

export default function Page() {
  return <SchemesAdmin />;
}
