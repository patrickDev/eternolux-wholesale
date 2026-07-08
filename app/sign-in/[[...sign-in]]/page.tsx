import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "center",
      minHeight: "100vh", background: "#FBF9F6",
      fontFamily: "'Montserrat', sans-serif",
    }}>
      <div style={{ textAlign: "center" }}>
        <div style={{
          fontFamily: "'Cormorant Garamond', serif",
          fontWeight: 600, fontSize: 28, marginBottom: 24, letterSpacing: 0.5,
        }}>
          Eterno<span style={{ color: "#C41230" }}>Lux</span>
          <span style={{ display: "block", fontSize: 11, fontFamily: "'Montserrat', sans-serif", fontWeight: 600, letterSpacing: 3, textTransform: "uppercase", color: "#8A8178", marginTop: 4 }}>
            Sourcing Ledger
          </span>
        </div>
        <SignIn />
      </div>
    </div>
  );
}
