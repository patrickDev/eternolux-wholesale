import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function Home() {
  const { userId, sessionClaims } = await auth();
  const role = (sessionClaims?.metadata as { role?: string })?.role;
  if (userId && (role === "admin" || role === "superadmin")) {
    redirect("/admin/sourcing");
  }

  return (
    <div style={{
      background: "#FAF7F2", minHeight: "100vh",
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
    }}>

      <main style={{ textAlign: "center", padding: "0 24px" }}>

        <h1 style={{
          fontFamily: "var(--font-display,'Cormorant Garamond',serif)",
          fontWeight: 600, fontSize: "clamp(56px, 10vw, 100px)",
          lineHeight: 1, margin: "0 0 8px", color: "#1C1612", letterSpacing: -1,
        }}>
          Eterno<span style={{ color: "#C41230" }}>Lux</span>
        </h1>

        <p style={{
          fontSize: 10, fontWeight: 700, letterSpacing: "0.22em",
          textTransform: "uppercase", color: "#A07840", margin: "0 0 48px",
        }}>
          Wholesale
        </p>

        <Link href="/sign-in" style={{
          display: "inline-block",
          background: "#1C1612", color: "#FAF7F2",
          padding: "12px 40px", borderRadius: 3,
          fontWeight: 700, fontSize: 11,
          letterSpacing: "0.14em", textDecoration: "none",
          textTransform: "uppercase",
        }}>
          Sign in
        </Link>

      </main>

      <footer style={{
        position: "fixed", bottom: 20,
        fontSize: 10, color: "#C0B09A", letterSpacing: "0.08em",
      }}>
        © {new Date().getFullYear()} EternoLux — Internal use only
      </footer>

    </div>
  );
}
