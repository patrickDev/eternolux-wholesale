/**
 * WholesaleAppLink — drop this into the EternoLux admin navigation.
 *
 * Usage in eternolux admin:
 *   import { WholesaleAppLink } from "@/components/WholesaleAppLink"
 *   <WholesaleAppLink />
 *
 * Copy this file into the EternoLux project as:
 *   components/WholesaleAppLink.tsx
 *
 * Set NEXT_PUBLIC_WHOLESALE_APP_URL in EternoLux .env.local:
 *   NEXT_PUBLIC_WHOLESALE_APP_URL=https://wholesale.your-domain.com
 */

const WHOLESALE_URL = process.env.NEXT_PUBLIC_WHOLESALE_APP_URL ?? "http://localhost:3000";

export function WholesaleAppLink() {
  return (
    <a
      href={`${WHOLESALE_URL}/admin/sourcing`}
      target="_blank"
      rel="noopener noreferrer"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "8px 16px",
        background: "#1A1613",
        color: "#F1ECE4",
        fontFamily: '"Montserrat", sans-serif',
        fontWeight: 600,
        fontSize: 13,
        textDecoration: "none",
        borderRadius: 4,
        letterSpacing: "0.05em",
      }}
    >
      <span style={{ color: "#C41230" }}>●</span>
      Wholesale Sourcing
    </a>
  );
}
