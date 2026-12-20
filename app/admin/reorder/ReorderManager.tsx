"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { Toast, type ToastState, ConfirmModal, type ConfirmState } from "@/lib/admin-ui";

const INK = "#1C1612", CREAM = "#FAF7F2", CARD = "#FFFFFF", BORDER = "#E2D9CE";
const MUTED = "#8A7968", GOLD = "#A07840", RED = "#C41230", GREEN = "#1B6B3A";
const AMBER = "#C07820";

const card: React.CSSProperties = { background: CARD, border: `1px solid ${BORDER}`, borderRadius: 4, boxShadow: "0 2px 8px rgba(28,22,18,.07)" };
const inp: React.CSSProperties = { border: `1px solid ${BORDER}`, borderRadius: 3, padding: "8px 12px", fontSize: 12, fontFamily: "inherit", background: CARD, color: INK };
const label: React.CSSProperties = { display: "block", fontSize: 9, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: GOLD, marginBottom: 5 };
const btnP: React.CSSProperties = { background: RED, color: "#fff", padding: "8px 18px", borderRadius: 3, fontWeight: 700, fontSize: 10, letterSpacing: "0.1em", cursor: "pointer", border: "none", fontFamily: "inherit", textTransform: "uppercase" as const };
const btnG: React.CSSProperties = { background: "transparent", color: INK, padding: "7px 14px", borderRadius: 3, fontWeight: 600, fontSize: 11, cursor: "pointer", border: `1px solid ${BORDER}`, fontFamily: "inherit" };
const btnGold: React.CSSProperties = { background: "transparent", color: GOLD, padding: "6px 12px", borderRadius: 3, fontWeight: 700, fontSize: 9, letterSpacing: "0.08em", cursor: "pointer", border: `1px solid ${GOLD}`, fontFamily: "inherit", textTransform: "uppercase" as const };

const fmt = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(n);

const fmtPeriod = (start: string, end: string) => {
  if (!start) return "—";
  const o: Intl.DateTimeFormatOptions = { month: "short", year: "numeric" };
  const s = new Date(start).toLocaleDateString("en-US", o);
  const e = end ? new Date(end).toLocaleDateString("en-US", o) : "";
  return s === e || !e ? s : `${s} – ${e}`;
};

type Rec = "Reorder" | "Hold" | "Monitor" | "Discontinue";
const REC: Record<Rec, { color: string; bg: string; border: string }> = {
  Reorder:     { color: GREEN,  bg: "#E4F0E9", border: "#B8D9C4" },
  Hold:        { color: GOLD,   bg: "#F7F0E6", border: "#E2C98A" },
  Monitor:     { color: AMBER,  bg: "#FDF3E3", border: "#F0D9A0" },
  Discontinue: { color: RED,    bg: "#FAEAEC", border: "#F0C0C8" },
};

const RANK_COLOR = (r: number) =>
  r === 1 ? "#C9A84C" : r === 2 ? "#9BA5B0" : r === 3 ? "#B87333" : MUTED;

type Row = {
  id: string; name: string; brand?: string | null; category?: string | null; status: string;
  supplierNames: string[];
  totalOrdered: number; totalCost: number; costPerUnit: number;
  sellPriceAvg: number; sellPriceMin: number; sellPriceMax: number;
  onHand: number; totalRevenue: number; unitsSold: number;
  cogs: number; benefit: number; margin: number; sellThrough: number;
  firstSale: string; lastSale: string; sellRank: number; recommendation: Rec;
  lastSupplier: { name: string; contact?: string | null; buyPrice: number; inboundShipping: number } | null;
};

type OrderForm = { supplierName: string; quantity: string; unitPrice: string; shipping: string; notes: string };
const emptyForm = (row: Row): OrderForm => ({
  supplierName: row.lastSupplier?.name ?? "",
  quantity: "",
  unitPrice: String(row.lastSupplier?.buyPrice ?? ""),
  shipping: String(row.lastSupplier?.inboundShipping ?? ""),
  notes: "",
});

export function ReorderManager() {
  const { getToken } = useAuth();

  const [rows, setRows]       = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast]     = useState<ToastState>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);

  const [supplierQ, setSupplierQ] = useState("");
  const [productQ,  setProductQ]  = useState("");
  const [recFilter, setRecFilter] = useState<"all" | Rec>("all");

  const [orderTarget, setOrderTarget] = useState<Row | null>(null);
  const [orderForm,   setOrderForm]   = useState<OrderForm | null>(null);
  const [saving, setSaving]           = useState(false);

  const headers = useCallback(async () => {
    const t = await getToken();
    return { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) };
  }, [getToken]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/sourcing/reorder", { headers: await headers() });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
      setRows(await res.json());
    } catch (e: any) {
      setToast({ msg: e.message ?? "Failed to load", type: "error" });
    } finally { setLoading(false); }
  }, [headers]);

  useEffect(() => { load(); }, [load]);

  const filtered = rows.filter(r => {
    if (recFilter !== "all" && r.recommendation !== recFilter) return false;
    if (supplierQ.trim()) {
      const q = supplierQ.trim().toLowerCase();
      if (!r.supplierNames.some(s => s.toLowerCase().includes(q))) return false;
    }
    if (productQ.trim()) {
      const q = productQ.trim().toLowerCase();
      if (!r.name.toLowerCase().includes(q) && !(r.brand ?? "").toLowerCase().includes(q)) return false;
    }
    return true;
  });

  // Summary over filtered rows
  const tot = {
    ordered:  filtered.reduce((s, r) => s + r.totalOrdered, 0),
    sold:     filtered.reduce((s, r) => s + r.unitsSold, 0),
    stock:    filtered.reduce((s, r) => s + r.onHand, 0),
    cost:     filtered.reduce((s, r) => s + r.totalCost, 0),
    revenue:  filtered.reduce((s, r) => s + r.totalRevenue, 0),
    cogs:     filtered.reduce((s, r) => s + r.cogs, 0),
    benefit:  filtered.reduce((s, r) => s + r.benefit, 0),
  };

  const recCounts: Record<Rec, number> = { Reorder: 0, Hold: 0, Monitor: 0, Discontinue: 0 };
  for (const r of rows) recCounts[r.recommendation]++;

  const openOrder = (row: Row) => { setOrderTarget(row); setOrderForm(emptyForm(row)); };
  const closeOrder = () => { setOrderTarget(null); setOrderForm(null); };

  const submitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderTarget || !orderForm) return;
    setSaving(true);
    try {
      const unitCost = (+orderForm.unitPrice || 0) + (+orderForm.shipping || 0);
      const res = await fetch("/api/admin/sourcing/proformas", {
        method: "POST", headers: await headers(),
        body: JSON.stringify({
          supplierName: orderForm.supplierName, status: "draft",
          notes: orderForm.notes || null,
          items: [{ productId: orderTarget.id, productName: orderTarget.name, quantity: +orderForm.quantity || 0, unitPrice: unitCost }],
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
      setToast({ msg: `Draft proforma created for ${orderTarget.name}.`, type: "success" });
      closeOrder();
    } catch (e: any) {
      setToast({ msg: e.message ?? "Failed", type: "error" });
    } finally { setSaving(false); }
  };

  const discontinue = (row: Row) => {
    setConfirm({
      title: "Discontinue product?",
      msg: `${row.name} will be marked Discontinued. Reactivate it from the Sourcing catalog.`,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/sourcing/products/${row.id}`, {
            method: "PATCH", headers: await headers(),
            body: JSON.stringify({ status: "Discontinued" }),
          });
          if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
          setToast({ msg: `${row.name} marked as Discontinued.`, type: "success" });
          load();
        } catch (e: any) {
          setToast({ msg: e.message ?? "Failed", type: "error" });
        }
      },
    });
  };

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "60vh" }}>
      <span style={{ fontSize: 9, letterSpacing: "0.2em", textTransform: "uppercase", color: GOLD, fontWeight: 700 }}>Loading…</span>
    </div>
  );

  return (
    <div style={{ background: CREAM, minHeight: "100vh" }}>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #reorder-print, #reorder-print * { visibility: visible !important; }
          #reorder-print { position: fixed; inset: 0; padding: 20px 28px; background: #fff; font-size: 10px; }
          .no-print { display: none !important; }
          table { border-collapse: collapse; width: 100%; }
          th { background: #f0ebe4 !important; font-size: 7.5px; text-transform: uppercase; letter-spacing: 0.1em; padding: 5px 6px !important; border: 1px solid #d4c8bb; }
          td { padding: 5px 6px !important; border: 1px solid #ddd; font-size: 9px; }
          tr:nth-child(even) td { background: #fdfaf6; }
          @page { margin: 10mm; size: A3 landscape; }
        }
        @media screen { .print-only { display: none; } }
      `}</style>

      <Toast toast={toast} onClose={() => setToast(null)} />
      <ConfirmModal state={confirm} onClose={() => setConfirm(null)} />

      {/* Order Again Modal */}
      {orderTarget && orderForm && (
        <div className="no-print" style={{ position: "fixed", inset: 0, background: "rgba(28,22,18,.5)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div style={{ ...card, width: "100%", maxWidth: 500, padding: "28px 32px" }}>
            <div style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 22, fontWeight: 600, color: INK, marginBottom: 4 }}>Order Again</div>
            <div style={{ fontSize: 12, color: MUTED, marginBottom: 22 }}>
              {orderTarget.name}{orderTarget.brand ? ` · ${orderTarget.brand}` : ""}
            </div>
            <form onSubmit={submitOrder}>
              <div style={{ marginBottom: 14 }}>
                <label style={label}>Supplier *</label>
                <input value={orderForm.supplierName} onChange={e => setOrderForm(f => f && ({ ...f, supplierName: e.target.value }))}
                  style={{ ...inp, width: "100%", padding: "9px 12px" }} required list="sup-list" placeholder="Supplier name" />
                <datalist id="sup-list">
                  {orderTarget.supplierNames.map(s => <option key={s} value={s} />)}
                </datalist>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 14 }}>
                <div>
                  <label style={label}>Qty *</label>
                  <input type="number" min={1} value={orderForm.quantity} onChange={e => setOrderForm(f => f && ({ ...f, quantity: e.target.value }))} style={{ ...inp, width: "100%", padding: "9px 12px" }} required />
                </div>
                <div>
                  <label style={label}>Unit Price ($)</label>
                  <input type="number" min={0} step="0.01" value={orderForm.unitPrice} onChange={e => setOrderForm(f => f && ({ ...f, unitPrice: e.target.value }))} style={{ ...inp, width: "100%", padding: "9px 12px" }} />
                </div>
                <div>
                  <label style={label}>Shipping/Unit ($)</label>
                  <input type="number" min={0} step="0.01" value={orderForm.shipping} onChange={e => setOrderForm(f => f && ({ ...f, shipping: e.target.value }))} style={{ ...inp, width: "100%", padding: "9px 12px" }} />
                </div>
              </div>
              {(+orderForm.quantity > 0 || +orderForm.unitPrice > 0) && (
                <div style={{ background: CREAM, border: `1px solid ${BORDER}`, borderRadius: 3, padding: "9px 12px", marginBottom: 14, fontSize: 12, color: MUTED }}>
                  Total: <strong style={{ color: INK }}>{fmt((+orderForm.unitPrice + +orderForm.shipping) * (+orderForm.quantity || 0))}</strong>
                  {" "}({+orderForm.quantity || 0} × {fmt(+orderForm.unitPrice + +orderForm.shipping)}/unit)
                </div>
              )}
              <div style={{ marginBottom: 22 }}>
                <label style={label}>Notes</label>
                <input value={orderForm.notes} onChange={e => setOrderForm(f => f && ({ ...f, notes: e.target.value }))} style={{ ...inp, width: "100%", padding: "9px 12px" }} placeholder="Optional" />
              </div>
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" style={btnG} onClick={closeOrder}>Cancel</button>
                <button type="submit" style={btnP} disabled={saving}>{saving ? "Creating…" : "Create Draft Proforma"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="sc-page" id="reorder-print">

        {/* Print header */}
        <div className="print-only" style={{ marginBottom: 18, paddingBottom: 12, borderBottom: "2px solid #1C1612", display: "flex", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 8, letterSpacing: "0.2em", textTransform: "uppercase", color: "#A07840" }}>EternoLux Wholesale — Reorder Report</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: "#1C1612", marginTop: 4 }}>Product Performance &amp; Reorder Analysis</div>
          </div>
          <div style={{ textAlign: "right", fontSize: 9, color: "#8A7968" }}>
            {new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
            <br />{filtered.length} products
            {supplierQ && <><br />Supplier: {supplierQ}</>}
          </div>
        </div>

        {/* Screen header */}
        <div className="no-print" style={{ borderBottom: `1px solid ${BORDER}`, marginBottom: 24, padding: "32px 0 22px", display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
          <div style={{ flex: 1 }}>
            <span style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontWeight: 600, fontSize: 34, color: INK }}>Reorder</span>
            <p style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 14, color: MUTED, fontStyle: "italic", margin: "4px 0 0" }}>
              Full product performance — stock, revenue, profit &amp; sell ranking
            </p>
          </div>
          <button onClick={() => window.print()} style={{ ...btnP, display: "flex", alignItems: "center", gap: 7 }}>
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
              <rect x="1" y="4" width="12" height="8" rx="1" stroke="currentColor" strokeWidth="1.4"/>
              <path d="M4 4V1.5a.5.5 0 0 1 .5-.5h5a.5.5 0 0 1 .5.5V4" stroke="currentColor" strokeWidth="1.4"/>
              <rect x="3.5" y="7" width="7" height="3" rx=".5" fill="currentColor" opacity=".6"/>
            </svg>
            Download PDF
          </button>
        </div>

        {/* Decision filter pills */}
        <div className="no-print" style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
          {(["all", "Reorder", "Hold", "Monitor", "Discontinue"] as const).map(r => {
            const active = recFilter === r;
            const s = r === "all" ? null : REC[r];
            const count = r === "all" ? rows.length : recCounts[r];
            return (
              <button key={r} onClick={() => setRecFilter(r)} style={{
                padding: "6px 14px", borderRadius: 20, fontSize: 10, fontWeight: 700,
                letterSpacing: "0.08em", textTransform: "uppercase", cursor: "pointer",
                fontFamily: "inherit",
                border: active ? `2px solid ${s?.color ?? INK}` : `1px solid ${BORDER}`,
                background: active ? (s?.bg ?? CREAM) : CARD,
                color: active ? (s?.color ?? INK) : MUTED,
              }}>
                {r === "all" ? "All" : r} <span style={{ fontWeight: 400, opacity: 0.7 }}>({count})</span>
              </button>
            );
          })}
        </div>

        {/* Search filters */}
        <div className="no-print" style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap" }}>
          <div style={{ position: "relative", flex: 1, minWidth: 180 }}>
            <svg style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} width="13" height="13" viewBox="0 0 16 16" fill="none">
              <circle cx="7" cy="7" r="5" stroke={MUTED} strokeWidth="1.5"/><path d="M11 11l3 3" stroke={MUTED} strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
            <input value={supplierQ} onChange={e => setSupplierQ(e.target.value)} placeholder="Filter by supplier…" style={{ ...inp, width: "100%", paddingLeft: 30, padding: "8px 10px 8px 30px" }} />
          </div>
          <div style={{ position: "relative", flex: 1, minWidth: 180 }}>
            <svg style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} width="13" height="13" viewBox="0 0 16 16" fill="none">
              <circle cx="7" cy="7" r="5" stroke={MUTED} strokeWidth="1.5"/><path d="M11 11l3 3" stroke={MUTED} strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
            <input value={productQ} onChange={e => setProductQ(e.target.value)} placeholder="Filter by product or brand…" style={{ ...inp, width: "100%", paddingLeft: 30, padding: "8px 10px 8px 30px" }} />
          </div>
          {(supplierQ || productQ || recFilter !== "all") && (
            <button style={{ ...btnG, fontSize: 10 }} onClick={() => { setSupplierQ(""); setProductQ(""); setRecFilter("all"); }}>Clear</button>
          )}
        </div>

        {/* Summary bar */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 10, marginBottom: 20 }}>
          {[
            { label: "Products",   value: filtered.length.toString() },
            { label: "Ordered",    value: tot.ordered.toLocaleString() + " u" },
            { label: "Sold",       value: tot.sold.toLocaleString() + " u" },
            { label: "In Stock",   value: tot.stock.toLocaleString() + " u" },
            { label: "Cost Paid",  value: fmt(tot.cost),    color: MUTED },
            { label: "Revenue",    value: fmt(tot.revenue) },
            { label: "COGS",       value: fmt(tot.cogs),    color: MUTED },
            { label: "Net Benefit",value: (tot.benefit >= 0 ? "+" : "") + fmt(tot.benefit), color: tot.benefit >= 0 ? GREEN : RED },
          ].map(c => (
            <div key={c.label} style={{ ...card, padding: "12px 14px" }}>
              <div style={{ fontSize: 8, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: GOLD, marginBottom: 4 }}>{c.label}</div>
              <div style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 17, fontWeight: 600, color: c.color ?? INK }}>{c.value}</div>
            </div>
          ))}
        </div>

        {/* Main table */}
        <div style={card}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                {/* Section headers */}
                <tr style={{ background: "#F5F0EA" }}>
                  <th colSpan={2} style={{ padding: "7px 10px", textAlign: "left", fontSize: 8, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: INK, borderBottom: `1px solid ${BORDER}`, borderRight: `2px solid ${BORDER}` }}>
                    IDENTITY
                  </th>
                  <th colSpan={3} style={{ padding: "7px 10px", textAlign: "center", fontSize: 8, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: GREEN, borderBottom: `1px solid ${BORDER}`, borderRight: `2px solid ${BORDER}` }}>
                    PURCHASE
                  </th>
                  <th colSpan={4} style={{ padding: "7px 10px", textAlign: "center", fontSize: 8, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "#5B6FA6", borderBottom: `1px solid ${BORDER}`, borderRight: `2px solid ${BORDER}` }}>
                    SALES
                  </th>
                  <th colSpan={3} style={{ padding: "7px 10px", textAlign: "center", fontSize: 8, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: GOLD, borderBottom: `1px solid ${BORDER}`, borderRight: `2px solid ${BORDER}` }}>
                    PERFORMANCE
                  </th>
                  <th colSpan={2} style={{ padding: "7px 10px", textAlign: "center", fontSize: 8, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: MUTED, borderBottom: `1px solid ${BORDER}` }}>
                    DECISION
                  </th>
                </tr>
                {/* Column headers */}
                <tr style={{ background: CREAM }}>
                  {/* Identity */}
                  <th style={{ padding: "9px 10px 9px 16px", textAlign: "center", fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: GOLD, whiteSpace: "nowrap" }}>Rank</th>
                  <th style={{ padding: "9px 10px", textAlign: "left", fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: GOLD, borderRight: `2px solid ${BORDER}`, whiteSpace: "nowrap" }}>Product · Supplier · Period</th>
                  {/* Purchase */}
                  <th style={{ padding: "9px 10px", textAlign: "right", fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: GOLD, whiteSpace: "nowrap" }}>Units Ordered</th>
                  <th style={{ padding: "9px 10px", textAlign: "right", fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: GOLD, whiteSpace: "nowrap" }}>Buy Price/unit</th>
                  <th style={{ padding: "9px 10px", textAlign: "right", fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: GOLD, borderRight: `2px solid ${BORDER}`, whiteSpace: "nowrap" }}>Total Cost Paid</th>
                  {/* Sales */}
                  <th style={{ padding: "9px 10px", textAlign: "right", fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: GOLD, whiteSpace: "nowrap" }}>Units Sold</th>
                  <th style={{ padding: "9px 10px", textAlign: "right", fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: GOLD, whiteSpace: "nowrap" }}>Sell Price/unit</th>
                  <th style={{ padding: "9px 10px", textAlign: "right", fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: GOLD, whiteSpace: "nowrap" }}>Revenue</th>
                  <th style={{ padding: "9px 10px", textAlign: "right", fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: GOLD, borderRight: `2px solid ${BORDER}`, whiteSpace: "nowrap" }}>In Stock</th>
                  {/* Performance */}
                  <th style={{ padding: "9px 10px", textAlign: "right", fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: GOLD, whiteSpace: "nowrap" }}>COGS</th>
                  <th style={{ padding: "9px 10px", textAlign: "right", fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: GOLD, whiteSpace: "nowrap" }}>Benefit</th>
                  <th style={{ padding: "9px 10px", textAlign: "right", fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: GOLD, borderRight: `2px solid ${BORDER}`, whiteSpace: "nowrap" }}>Sell-through</th>
                  {/* Decision */}
                  <th style={{ padding: "9px 10px", textAlign: "center", fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: GOLD, whiteSpace: "nowrap" }}>Decision</th>
                  <th className="no-print" style={{ padding: "9px 16px 9px 10px" }} />
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={15} style={{ padding: "40px", textAlign: "center", color: MUTED }}>No products match your filters</td></tr>
                ) : filtered.map((r, i) => {
                  const rec = REC[r.recommendation];
                  const rc  = RANK_COLOR(r.sellRank);
                  const stC = r.sellThrough >= 70 ? GREEN : r.sellThrough >= 40 ? GOLD : RED;
                  const sellPriceLabel = r.sellPriceMin === r.sellPriceMax
                    ? fmt(r.sellPriceAvg)
                    : `${fmt(r.sellPriceMin)}–${fmt(r.sellPriceMax)}`;

                  return (
                    <tr key={r.id} style={{ borderTop: `1px solid ${BORDER}`, background: i % 2 === 0 ? CARD : "#FDFAF6" }}>

                      {/* Rank */}
                      <td style={{ padding: "12px 10px 12px 16px", textAlign: "center", verticalAlign: "middle" }}>
                        <div style={{ width: 30, height: 30, borderRadius: "50%", margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "center", background: r.sellRank <= 3 ? rc : CREAM, border: `2px solid ${rc}` }}>
                          <span style={{ fontSize: 10, fontWeight: 800, color: r.sellRank <= 3 ? "#fff" : rc }}>#{r.sellRank}</span>
                        </div>
                      </td>

                      {/* Product + Supplier + Period */}
                      <td style={{ padding: "12px 10px", borderRight: `2px solid ${BORDER}`, minWidth: 180 }}>
                        <div style={{ fontWeight: 700, color: INK, fontSize: 12 }}>{r.name}</div>
                        {(r.brand || r.category) && (
                          <div style={{ fontSize: 10, color: GOLD, textTransform: "uppercase", letterSpacing: "0.05em", marginTop: 1 }}>
                            {[r.brand, r.category].filter(Boolean).join(" · ")}
                          </div>
                        )}
                        {r.supplierNames.length > 0 && (
                          <div style={{ fontSize: 10, color: MUTED, marginTop: 3 }}>{r.supplierNames.join(", ")}</div>
                        )}
                        <div style={{ fontSize: 10, color: MUTED, marginTop: 2, fontStyle: "italic" }}>{fmtPeriod(r.firstSale, r.lastSale)}</div>
                        {r.status === "Discontinued" && (
                          <span style={{ fontSize: 9, color: RED, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase" }}>Discontinued</span>
                        )}
                      </td>

                      {/* Units ordered */}
                      <td style={{ padding: "12px 10px", textAlign: "right", verticalAlign: "middle" }}>
                        <span style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 20, fontWeight: 600, color: INK }}>{r.totalOrdered.toLocaleString()}</span>
                      </td>

                      {/* Buy price/unit */}
                      <td style={{ padding: "12px 10px", textAlign: "right", verticalAlign: "middle" }}>
                        <div style={{ fontWeight: 600, color: INK }}>{r.costPerUnit > 0 ? fmt(r.costPerUnit) : "—"}</div>
                      </td>

                      {/* Total cost paid */}
                      <td style={{ padding: "12px 10px", textAlign: "right", verticalAlign: "middle", borderRight: `2px solid ${BORDER}` }}>
                        <div style={{ fontWeight: 600, color: MUTED }}>{r.totalCost > 0 ? fmt(r.totalCost) : "—"}</div>
                      </td>

                      {/* Units sold */}
                      <td style={{ padding: "12px 10px", textAlign: "right", verticalAlign: "middle" }}>
                        <span style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 20, fontWeight: 600, color: INK }}>{r.unitsSold.toLocaleString()}</span>
                      </td>

                      {/* Sell price/unit */}
                      <td style={{ padding: "12px 10px", textAlign: "right", verticalAlign: "middle" }}>
                        <div style={{ fontWeight: 600, color: INK }}>{r.sellPriceAvg > 0 ? sellPriceLabel : "—"}</div>
                        {r.sellPriceMin !== r.sellPriceMax && r.sellPriceAvg > 0 && (
                          <div style={{ fontSize: 9, color: MUTED }}>avg {fmt(r.sellPriceAvg)}</div>
                        )}
                      </td>

                      {/* Revenue */}
                      <td style={{ padding: "12px 10px", textAlign: "right", verticalAlign: "middle" }}>
                        <div style={{ fontWeight: 600, color: INK }}>{r.totalRevenue > 0 ? fmt(r.totalRevenue) : "—"}</div>
                        {r.unitsSold > 0 && r.totalRevenue > 0 && (
                          <div style={{ fontSize: 9, color: MUTED }}>{fmt(r.totalRevenue / r.unitsSold)}/unit</div>
                        )}
                      </td>

                      {/* In stock */}
                      <td style={{ padding: "12px 10px", textAlign: "right", verticalAlign: "middle", borderRight: `2px solid ${BORDER}` }}>
                        <span style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 22, fontWeight: 600, color: r.onHand > 10 ? GREEN : r.onHand > 0 ? GOLD : RED }}>
                          {r.onHand}
                        </span>
                        <div style={{ fontSize: 9, color: MUTED }}>
                          {r.onHand > 10 ? "In Stock" : r.onHand > 0 ? "Low" : "Out"}
                        </div>
                      </td>

                      {/* COGS */}
                      <td style={{ padding: "12px 10px", textAlign: "right", verticalAlign: "middle" }}>
                        <div style={{ color: MUTED }}>{r.cogs > 0 ? fmt(r.cogs) : "—"}</div>
                        {r.unitsSold > 0 && r.cogs > 0 && (
                          <div style={{ fontSize: 9, color: MUTED }}>{fmt(r.cogs / r.unitsSold)}/unit</div>
                        )}
                      </td>

                      {/* Benefit */}
                      <td style={{ padding: "12px 10px", textAlign: "right", verticalAlign: "middle" }}>
                        <div style={{ fontWeight: 700, color: r.benefit >= 0 ? GREEN : RED }}>
                          {r.benefit !== 0 ? (r.benefit >= 0 ? "+" : "") + fmt(r.benefit) : "—"}
                        </div>
                        {r.totalRevenue > 0 && (
                          <div style={{ fontSize: 9, color: r.margin >= 0 ? GREEN : RED }}>
                            {r.margin >= 0 ? "+" : ""}{r.margin.toFixed(1)}%
                          </div>
                        )}
                      </td>

                      {/* Sell-through */}
                      <td style={{ padding: "12px 10px", textAlign: "right", verticalAlign: "middle", borderRight: `2px solid ${BORDER}` }}>
                        {r.totalOrdered > 0 ? (
                          <>
                            <span style={{ fontWeight: 700, color: stC }}>{r.sellThrough.toFixed(0)}%</span>
                            <div className="no-print" style={{ marginTop: 4, height: 3, background: BORDER, borderRadius: 2, width: 50, marginLeft: "auto" }}>
                              <div style={{ height: 3, borderRadius: 2, background: stC, width: `${Math.min(r.sellThrough, 100)}%` }} />
                            </div>
                          </>
                        ) : <span style={{ color: MUTED }}>—</span>}
                      </td>

                      {/* Decision badge */}
                      <td style={{ padding: "12px 10px", textAlign: "center", verticalAlign: "middle" }}>
                        <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", padding: "4px 10px", borderRadius: 2, color: rec.color, background: rec.bg, border: `1px solid ${rec.border}`, whiteSpace: "nowrap" }}>
                          {r.recommendation}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="no-print" style={{ padding: "12px 16px 12px 10px", verticalAlign: "middle" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 5, alignItems: "flex-end" }}>
                          <button style={btnGold} onClick={() => openOrder(r)}>Order Again</button>
                          {r.status !== "Discontinued" && (
                            <button style={{ ...btnG, fontSize: 9, color: RED, borderColor: "#F0C0C8", padding: "4px 10px", textTransform: "uppercase" as const, letterSpacing: "0.04em" }}
                              onClick={() => discontinue(r)}>
                              Discontinue
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              {/* Totals */}
              <tfoot>
                <tr style={{ borderTop: `2px solid ${BORDER}`, background: "#F5F0EA" }}>
                  <td colSpan={2} style={{ padding: "10px 10px 10px 16px", fontWeight: 700, fontSize: 11, borderRight: `2px solid ${BORDER}` }}>
                    Totals · {filtered.length} products
                  </td>
                  <td style={{ padding: "10px", textAlign: "right", fontWeight: 700 }}>{tot.ordered.toLocaleString()}</td>
                  <td />
                  <td style={{ padding: "10px", textAlign: "right", fontWeight: 700, color: MUTED, borderRight: `2px solid ${BORDER}` }}>{fmt(tot.cost)}</td>
                  <td style={{ padding: "10px", textAlign: "right", fontWeight: 700 }}>{tot.sold.toLocaleString()}</td>
                  <td />
                  <td style={{ padding: "10px", textAlign: "right", fontWeight: 700 }}>{fmt(tot.revenue)}</td>
                  <td style={{ padding: "10px", textAlign: "right", fontWeight: 700, borderRight: `2px solid ${BORDER}` }}>{tot.stock.toLocaleString()}</td>
                  <td style={{ padding: "10px", textAlign: "right", fontWeight: 700, color: MUTED }}>{fmt(tot.cogs)}</td>
                  <td style={{ padding: "10px", textAlign: "right", fontWeight: 700, color: tot.benefit >= 0 ? GREEN : RED }}>
                    {tot.benefit >= 0 ? "+" : ""}{fmt(tot.benefit)}
                    {tot.revenue > 0 && <div style={{ fontSize: 9, fontWeight: 400 }}>{((tot.benefit / tot.revenue) * 100).toFixed(1)}% margin</div>}
                  </td>
                  <td colSpan={3} style={{ borderRight: `2px solid ${BORDER}` }} />
                  <td className="no-print" />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Legend */}
        <div className="no-print" style={{ marginTop: 14, display: "flex", gap: 20, flexWrap: "wrap", fontSize: 11, color: MUTED }}>
          <span><strong style={{ color: GREEN }}>Reorder</strong> — profitable + ≤5 in stock</span>
          <span><strong style={{ color: GOLD }}>Hold</strong> — profitable + stock OK</span>
          <span><strong style={{ color: AMBER }}>Monitor</strong> — not profitable + stock remaining</span>
          <span><strong style={{ color: RED }}>Discontinue</strong> — not profitable + out of stock</span>
          <span style={{ marginLeft: "auto" }}>Ranking = global sell rank by units sold · COGS = cost of goods sold</span>
        </div>
      </div>
    </div>
  );
}
