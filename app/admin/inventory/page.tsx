import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { InventoryManager } from "./InventoryManager";

export default async function InventoryPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  const user = await currentUser();
  if ((user?.publicMetadata as { role?: string })?.role !== "superadmin") redirect("/unauthorized");
  return <InventoryManager />;
}
