import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { ProformaManager } from "./ProformaManager";

export default async function ProformasPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  const user = await currentUser();
  if ((user?.publicMetadata as { role?: string })?.role !== "superadmin") redirect("/unauthorized");
  return <ProformaManager />;
}
