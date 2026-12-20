import { auth } from "@clerk/nextjs/server";

export async function requireAdmin(): Promise<Response | null> {
  try {
    const { userId, sessionClaims } = await auth();
    if (!userId) return Response.json({ error: "Not signed in" }, { status: 401 });
    const role = (sessionClaims?.metadata as { role?: string })?.role;
    if (role !== "admin" && role !== "superadmin") {
      return Response.json({ error: "Admin only" }, { status: 403 });
    }
    return null;
  } catch (e: any) {
    console.error("[requireAdmin]", e);
    return Response.json(
      { error: "Auth error: " + (e?.message ?? "unknown") },
      { status: 500 },
    );
  }
}
