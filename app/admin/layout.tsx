"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { SignOutButton } from "@clerk/nextjs";

const NAV = [
  { href: "/admin/sourcing",   label: "Sourcing" },
  { href: "/admin/inventory",  label: "Inventory" },
  { href: "/admin/proformas",  label: "Proformas" },
  { href: "/admin/demand",     label: "Sold" },
  { href: "/admin/reorder",    label: "Reorder" },
];

const INK    = "#1C1612";
const GOLD   = "#A07840";
const BORDER = "#E2D9CE";
const CREAM  = "#FAF7F2";
const RED    = "#C41230";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => { setOpen(false); }, [path]);

  return (
    <div style={{ background: CREAM, minHeight: "100vh" }}>

      {/* Nav bar */}
      <nav style={{ borderBottom: `1px solid ${BORDER}`, background: "#fff" }}>
        <div style={{ display: "flex", alignItems: "center", padding: "0 20px", height: 52 }}>

          {/* Mobile hamburger — left side */}
          <button
            className="sc-nav-mobile"
            onClick={() => setOpen(o => !o)}
            aria-label="Toggle menu"
            style={{
              display: "none", background: "none", border: "none",
              cursor: "pointer", padding: "6px 10px 6px 0", color: INK,
              flexShrink: 0,
            }}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <line x1="2" y1="5"  x2="18" y2="5"  stroke={INK} strokeWidth="1.8" strokeLinecap="round"/>
              <line x1="2" y1="10" x2="18" y2="10" stroke={INK} strokeWidth="1.8" strokeLinecap="round"/>
              <line x1="2" y1="15" x2="18" y2="15" stroke={INK} strokeWidth="1.8" strokeLinecap="round"/>
            </svg>
          </button>

          {/* Wordmark */}
          <span style={{
            fontFamily: "var(--font-display,'Cormorant Garamond',serif)",
            fontWeight: 600, fontSize: 18, color: INK,
            letterSpacing: 1, flexShrink: 0,
          }}>
            Eterno<span style={{ color: RED }}>Lux</span>
          </span>

          {/* Desktop tabs */}
          <div className="sc-nav-desktop" style={{ display: "flex", alignItems: "center", marginLeft: 32, flex: 1 }}>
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
            <div style={{ marginLeft: "auto" }}>
              <SignOutButton redirectUrl="/sign-in">
                <button style={{
                  background: "none", border: `1px solid ${BORDER}`,
                  borderRadius: 3, padding: "6px 14px",
                  fontSize: 10, fontWeight: 700, letterSpacing: "0.1em",
                  textTransform: "uppercase", color: GOLD,
                  cursor: "pointer", fontFamily: "inherit",
                }}>
                  Sign out
                </button>
              </SignOutButton>
            </div>
          </div>

        </div>
      </nav>

      {/* Mobile drawer backdrop */}
      {open && (
        <div
          className="sc-nav-mobile"
          onClick={() => setOpen(false)}
          style={{
            display: "block",
            position: "fixed", inset: 0,
            background: "rgba(28,22,18,.45)",
            zIndex: 40,
          }}
        />
      )}

      {/* Mobile drawer — slides in from left */}
      <div
        className="sc-nav-mobile"
        style={{
          display: "flex",
          flexDirection: "column",
          position: "fixed", top: 0, left: 0, bottom: 0,
          width: 240,
          background: "#fff",
          borderRight: `1px solid ${BORDER}`,
          boxShadow: "4px 0 24px rgba(28,22,18,.12)",
          zIndex: 50,
          transform: open ? "translateX(0)" : "translateX(-100%)",
          transition: "transform .25s ease",
        }}
      >
        {/* Drawer header */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "0 20px", height: 52,
          borderBottom: `1px solid ${BORDER}`,
        }}>
          <span style={{
            fontFamily: "var(--font-display,'Cormorant Garamond',serif)",
            fontWeight: 600, fontSize: 17, color: INK, letterSpacing: 1,
          }}>
            Eterno<span style={{ color: RED }}>Lux</span>
          </span>
          <button
            onClick={() => setOpen(false)}
            style={{ background: "none", border: "none", cursor: "pointer", color: INK, padding: 4 }}
            aria-label="Close menu"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <line x1="3" y1="3" x2="15" y2="15" stroke={INK} strokeWidth="1.8" strokeLinecap="round"/>
              <line x1="15" y1="3" x2="3" y2="15" stroke={INK} strokeWidth="1.8" strokeLinecap="round"/>
            </svg>
          </button>
        </div>

        {/* Nav links */}
        <nav style={{ flex: 1, paddingTop: 8 }}>
          {NAV.map(({ href, label }) => {
            const active = path.startsWith(href);
            return (
              <Link key={href} href={href} style={{
                display: "block",
                padding: "14px 24px",
                fontSize: 11, fontWeight: 700,
                letterSpacing: "0.14em", textTransform: "uppercase",
                textDecoration: "none",
                color: active ? RED : INK,
                borderLeft: active ? `3px solid ${RED}` : "3px solid transparent",
                background: active ? "#FDF5F5" : "transparent",
              }}>
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Sign out at bottom */}
        <div style={{ borderTop: `1px solid ${BORDER}`, padding: "12px 0" }}>
          <SignOutButton redirectUrl="/sign-in">
            <button style={{
              display: "block", width: "100%", textAlign: "left",
              padding: "14px 24px",
              fontSize: 11, fontWeight: 700,
              letterSpacing: "0.14em", textTransform: "uppercase",
              color: GOLD, background: "transparent",
              border: "none", cursor: "pointer", fontFamily: "inherit",
            }}>
              Sign Out
            </button>
          </SignOutButton>
        </div>
      </div>

      <style>{`
        @media (max-width: 640px) {
          .sc-nav-desktop { display: none !important; }
          .sc-nav-mobile  { display: flex !important; }
        }
        @media (min-width: 641px) {
          .sc-nav-mobile { display: none !important; }
        }
      `}</style>

      {children}
    </div>
  );
}
