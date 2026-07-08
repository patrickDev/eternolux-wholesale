import Link from "next/link";

export default function NotFound() {
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", minHeight: "100vh", background: "#FBF9F6",
      textAlign: "center", padding: "0 24px",
    }}>
      <div style={{
        fontFamily: "var(--font-display,'Cormorant Garamond',serif)",
        fontWeight: 600, fontSize: 120, lineHeight: 1,
        color: "#E7E0D6", letterSpacing: -4, userSelect: "none",
      }}>
        404
      </div>

      <div style={{
        fontFamily: "var(--font-display,'Cormorant Garamond',serif)",
        fontWeight: 500, fontSize: 28, marginTop: -12, marginBottom: 8,
        color: "#1A1613", letterSpacing: 0.3,
      }}>
        Page not found
      </div>

      <p style={{ fontSize: 13, color: "#8A8178", maxWidth: 320, lineHeight: 1.7, margin: "0 0 32px" }}>
        The page you&rsquo;re looking for doesn&rsquo;t exist or has been moved.
      </p>

      <Link href="/" style={{
        background: "#C41230", color: "#fff", padding: "10px 24px",
        borderRadius: 8, fontWeight: 700, fontSize: 12,
        letterSpacing: "0.06em", textDecoration: "none",
        fontFamily: "var(--font-sans,'Montserrat',sans-serif)",
      }}>
        Back to home
      </Link>

      <div style={{
        marginTop: 48, fontSize: 11, letterSpacing: 3,
        textTransform: "uppercase", color: "#B08D57", fontWeight: 600,
      }}>
        Eterno<span style={{ color: "#C41230" }}>Lux</span>
      </div>
    </div>
  );
}
