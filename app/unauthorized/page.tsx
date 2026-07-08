"use client";

import { useClerk } from "@clerk/nextjs";
import { useEffect } from "react";

export default function UnauthorizedPage() {
  const { signOut } = useClerk();

  useEffect(() => {
    signOut({ redirectUrl: "/sign-in" });
  }, [signOut]);

  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", minHeight: "100vh", background: "#FBF9F6",
      textAlign: "center", gap: 12,
    }}>
      <div style={{
        fontFamily: "var(--font-display,'Cormorant Garamond',serif)",
        fontWeight: 600, fontSize: 22, color: "#1A1613",
      }}>
        Eterno<span style={{ color: "#C41230" }}>Lux</span>
      </div>
      <p style={{ fontSize: 13, color: "#8A8178" }}>
        Access denied — signing you out…
      </p>
    </div>
  );
}
