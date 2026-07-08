"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/admin/sourcing",   label: "Sourcing" },
  { href: "/admin/inventory",  label: "Inventory" },
  { href: "/admin/proformas",  label: "Proformas" },
  { href: "/admin/demand",     label: "Demand" },
];

const INK    = "#1C1612";
const GOLD   = "#A07840";
const BORDER = "#E2D9CE";
const CREAM  = "#FAF7F2";
const RED    = "#C41230";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();

  return (
    <div style={{ background: CREAM, minHeight: "100vh" }}>
      {/* Module nav bar */}
      <nav style={{
        borderBottom: `1px solid ${BORDER}`,
        background: "#fff",
        display: "flex",
        alignItems: "center",
        gap: 0,
        padding: "0 40px",
        overflowX: "auto",
        WebkitOverflowScrolling: "touch" as any,
      }}>
        {/* Mini wordmark */}
        <span style={{
          fontFamily: "var(--font-display,'Cormorant Garamond',serif)",
          fontWeight: 600, fontSize: 18, color: INK,
          letterSpacing: 1, marginRight: 32, whiteSpace: "nowrap", flexShrink: 0,
        }}>
          Eterno<span style={{ color: RED }}>Lux</span>
        </span>

        {NAV.map(({ href, label }) => {
          const active = path.startsWith(href);
          return (
            <Link key={href} href={href} style={{
              display: "inline-block",
              padding: "16px 18px",
              fontSize: 10, fontWeight: 700,
              letterSpacing: "0.14em", textTransform: "uppercase",
              textDecoration: "none",
              color: active ? INK : GOLD,
              borderBottom: active ? `2px solid ${RED}` : "2px solid transparent",
              marginBottom: -1,
              whiteSpace: "nowrap",
              transition: "color .15s",
            }}>
              {label}
            </Link>
          );
        })}
      </nav>

      {children}
    </div>
  );
}
