import { auth, currentUser } from "@clerk/nextjs/server";

export async function requireAdmin(): Promise<Response | null> {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Not signed in" }, { status: 401 });
  const user = await currentUser();
  const role = (user?.publicMetadata as { role?: string })?.role;
  if (role !== "superadmin") return Response.json({ error: "Admin only" }, { status: 403 });
  return null;
}
