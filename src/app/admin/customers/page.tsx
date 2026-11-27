import { Customers } from "@/features/admin/Panels";

export const instant = false;
export const metadata = { title: "Customers" };

export default function Page() {
  return <Customers />;
}
