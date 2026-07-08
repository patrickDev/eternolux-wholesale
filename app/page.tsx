import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function Home() {
  const { userId, sessionClaims } = await auth();
  if (userId && (sessionClaims?.metadata as { role?: string })?.role === "admin") {
    redirect("/admin/sourcing");
  }

  return (
    <div style={{ background: "#FBF9F6", minHeight: "100vh", display: "flex", flexDirection: "column" }}>

      {/* Nav */}
      <nav style={{
        borderBottom: "1px solid #E7E0D6", padding: "0 40px",
        display: "flex", alignItems: "center", justifyContent: "space-between", height: 64,
      }}>
        <div style={{
          fontFamily: "var(--font-display,'Cormorant Garamond',serif)",
          fontWeight: 600, fontSize: 22, letterSpacing: 0.5,
        }}>
          Eterno<span style={{ color: "#C41230" }}>Lux</span>
        </div>
        <Link href="/sign-in" style={{
          background: "#C41230", color: "#fff", padding: "8px 20px",
          borderRadius: 8, fontWeight: 700, fontSize: 11,
          letterSpacing: "0.07em", textDecoration: "none",
          textTransform: "uppercase",
        }}>
          Sign in
        </Link>
      </nav>

      {/* Hero */}
      <main style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "80px 24px", textAlign: "center" }}>

        {/* Eyebrow */}
        <div style={{
          fontSize: 10, fontWeight: 700, letterSpacing: "0.18em",
          textTransform: "uppercase", color: "#B08D57", marginBottom: 24,
        }}>
          Wholesale &amp; Product Intelligence
        </div>

        {/* Wordmark */}
        <h1 style={{
          fontFamily: "var(--font-display,'Cormorant Garamond',serif)",
          fontWeight: 600, fontSize: "clamp(52px, 8vw, 96px)",
          lineHeight: 1, margin: "0 0 6px", letterSpacing: -1, color: "#1A1613",
        }}>
          Eterno<span style={{ color: "#C41230" }}>Lux</span>
        </h1>

        <div style={{
          fontSize: 11, fontWeight: 600, letterSpacing: "0.22em",
          textTransform: "uppercase", color: "#8A8178", marginBottom: 36,
        }}>
          Sourcing Ledger
        </div>

        {/* Divider */}
        <div style={{ width: 48, height: 1, background: "#B08D57", marginBottom: 36 }} />

        <p style={{
          fontSize: 15, color: "#8A8178", maxWidth: 480,
          lineHeight: 1.8, margin: "0 0 48px",
          fontFamily: "var(--font-display,'Cormorant Garamond',serif)",
          fontStyle: "italic",
        }}>
          Track supplier costs, platform fees, and profit margins — all in one place.
          Built for the EternoLux fragrance wholesale operation.
        </p>

        <Link href="/sign-in" style={{
          display: "inline-block",
          background: "#C41230", color: "#fff", padding: "14px 36px",
          borderRadius: 8, fontWeight: 700, fontSize: 11,
          letterSpacing: "0.1em", textDecoration: "none",
          textTransform: "uppercase",
        }}>
          Access the ledger
        </Link>

        {/* Feature pills */}
        <div style={{
          display: "flex", gap: 12, marginTop: 64, flexWrap: "wrap", justifyContent: "center",
        }}>
          {[
            "Supplier cost tracking",
            "Platform fee calculation",
            "Live profit preview",
            "Inventory valuation",
            "CSV export",
          ].map(f => (
            <span key={f} style={{
              fontSize: 11, background: "#fff", border: "1px solid #E7E0D6",
              borderRadius: 20, padding: "5px 14px", color: "#8A8178", fontWeight: 500,
            }}>
              {f}
            </span>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer style={{
        borderTop: "1px solid #E7E0D6", padding: "20px 40px",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        fontSize: 11, color: "#8A8178",
      }}>
        <span>© {new Date().getFullYear()} EternoLux Fragrance — Internal use only</span>
        <span style={{ letterSpacing: "0.05em", color: "#B08D57", fontWeight: 600 }}>
          Eterno<span style={{ color: "#C41230" }}>Lux</span>
        </span>
      </footer>

    </div>
  );
}
