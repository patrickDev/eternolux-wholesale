// app/admin/sourcing/page.tsx — the admin entry point.
// Server component gates access; the client island renders the catalog.

import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { SourcingCatalog } from "./SourcingCatalog";

export default async function SourcingAdminPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const user = await currentUser();
  if ((user?.publicMetadata as { role?: string })?.role !== "superadmin") redirect("/unauthorized");

  return <SourcingCatalog />;
}
