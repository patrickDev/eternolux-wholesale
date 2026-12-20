"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { Toast, type ToastState, ConfirmModal, type ConfirmState } from "@/lib/admin-ui";

const INK = "#1C1612", CREAM = "#FAF7F2", CARD = "#FFFFFF", BORDER = "#E2D9CE";
const MUTED = "#8A7968", GOLD = "#A07840", RED = "#C41230", GREEN = "#1B6B3A";

const card: React.CSSProperties = { background: CARD, border: `1px solid ${BORDER}`, borderRadius: 4, boxShadow: "0 2px 8px rgba(28,22,18,.07)" };
const label: React.CSSProperties = { display: "block", fontSize: 9, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: GOLD, marginBottom: 6 };
const inp: React.CSSProperties = { border: `1px solid ${BORDER}`, borderRadius: 3, padding: "8px 12px", fontSize: 13, width: "100%", fontFamily: "inherit", background: CREAM, color: INK };
const sel: React.CSSProperties = { ...inp, cursor: "pointer" };
const btnP: React.CSSProperties = { background: RED, color: "#fff", padding: "9px 20px", borderRadius: 3, fontWeight: 700, fontSize: 11, letterSpacing: "0.1em", cursor: "pointer", border: "none", fontFamily: "inherit", textTransform: "uppercase" as const };
const btnG: React.CSSProperties = { background: "transparent", color: INK, padding: "7px 14px", borderRadius: 3, fontWeight: 600, fontSize: 11, cursor: "pointer", border: `1px solid ${BORDER}`, fontFamily: "inherit" };
const th: React.CSSProperties = { fontWeight: 700, fontSize: 9, textTransform: "uppercase", letterSpacing: "0.12em", color: GOLD };

type Product = { id: string; name: string; brand?: string | null; suppliers?: { units: number }[] };
type Platform = { id: string; name: string };
type DemandRecord = {
  id: string;
  productId: string;
  platformId?: string | null;
  periodStart: string;
  periodEnd: string;
  unitsSold: number;
  revenue?: number | null;
  notes?: string | null;
  createdAt: number;
};

type Form = {
  productId: string;
  platformId: string;
  periodStart: string;
  periodEnd: string;
  unitsSold: string;
  revenue: string;
  notes: string;
};

const emptyForm = (): Form => ({
  productId: "", platformId: "", periodStart: "", periodEnd: "",
  unitsSold: "", revenue: "", notes: "",
});

function daysBetween(a: string, b: string) {
  return Math.max(1, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000));
}

export function DemandManager() {
  const { getToken } = useAuth();
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;

  const [products, setProducts] = useState<Product[]>([]);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [records, setRecords] = useState<DemandRecord[]>([]);
  const [form, setForm] = useState<Form>(emptyForm());
  const [filterProd, setFilterProd] = useState("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);

  const headers = useCallback(async () => {
    const t = await tokenRef.current();
    return { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [demRes, prodRes] = await Promise.all([
        fetch("/api/admin/sourcing/demand", { headers: await headers() }),
        fetch("/api/admin/sourcing/products", { headers: await headers() }),
      ]);
      if (!demRes.ok) throw new Error((await demRes.json().catch(() => ({}))).error ?? demRes.statusText);
      if (!prodRes.ok) throw new Error((await prodRes.json().catch(() => ({}))).error ?? prodRes.statusText);
      const dem = await demRes.json();
      const prods = await prodRes.json();
      setRecords(dem.records ?? []);
      setPlatforms(dem.platforms ?? []);
      setProducts(Array.isArray(prods) ? prods : []);
    } catch (e: any) {
      setToast({ msg: e.message ?? "Failed to load records", type: "error" });
    } finally { setLoading(false); }
  }, [headers]);

  useEffect(() => { load(); }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.productId || !form.periodStart || !form.periodEnd || !form.unitsSold) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/sourcing/demand", {
        method: "POST", headers: await headers(),
        body: JSON.stringify({
          ...form,
          unitsSold: +form.unitsSold,
          revenue: form.revenue ? +form.revenue : null,
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
      setForm(emptyForm()); load();
      setToast({ msg: "Sales record logged.", type: "success" });
    } catch (e: any) {
      setToast({ msg: e.message ?? "Failed to log sales record", type: "error" });
    } finally { setSaving(false); }
  };

  const del = (id: string) => {
    setConfirmState({
      title: "Remove record?",
      msg: "This sales record will be permanently deleted and velocity analytics will be recalculated.",
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/sourcing/demand/${id}`, { method: "DELETE", headers: await headers() });
          if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
          load();
          setToast({ msg: "Record deleted.", type: "success" });
        } catch (e: any) {
          setToast({ msg: e.message ?? "Failed to delete record", type: "error" });
        }
      },
    });
  };

  const displayed = useMemo(() =>
    filterProd === "all" ? records : records.filter(r => r.productId === filterProd),
    [records, filterProd]);

  // Per-product demand analytics
  const analytics = useMemo(() => {
    const map: Record<string, { totalUnits: number; totalDays: number; totalRevenue: number }> = {};
    for (const r of records) {
      const days = daysBetween(r.periodStart, r.periodEnd);
      if (!map[r.productId]) map[r.productId] = { totalUnits: 0, totalDays: 0, totalRevenue: 0 };
      map[r.productId].totalUnits += r.unitsSold;
      map[r.productId].totalDays += days;
      map[r.productId].totalRevenue += r.revenue ?? 0;
    }
    return Object.entries(map).map(([productId, d]) => {
      const product = products.find(p => p.id === productId);
      const sourcingUnits = (product?.suppliers ?? []).reduce((a, s) => a + (s.units || 0), 0);
      const remaining = Math.max(0, sourcingUnits - d.totalUnits);
      const avgDaily = d.totalDays > 0 ? d.totalUnits / d.totalDays : 0;
      const daysLeft = avgDaily > 0 ? Math.floor(remaining / avgDaily) : null;
      return { productId, product, avgDaily, daysLeft, totalUnits: d.totalUnits, totalRevenue: d.totalRevenue, sourcingUnits, remaining };
    }).sort((a, b) => b.totalUnits - a.totalUnits);
  }, [records, products]);

  const prodName = (id: string) => products.find(p => p.id === id)?.name ?? id;
  const platName = (id?: string | null) => id ? (platforms.find(p => p.id === id)?.name ?? id) : "—";

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "60vh", background: CREAM }}>
      <span style={{ fontSize: 9, letterSpacing: "0.2em", textTransform: "uppercase", color: GOLD, fontWeight: 700 }}>Loading…</span>
    </div>
  );

  return (
    <div style={{ background: CREAM, minHeight: "100vh" }}>
      <Toast toast={toast} onClose={() => setToast(null)} />
      <ConfirmModal state={confirmState} onClose={() => setConfirmState(null)} />
      <div className="sc-page">
        <header style={{ borderBottom: `1px solid ${BORDER}`, marginBottom: 36, padding: "36px 0 28px" }}>
          <span style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontWeight: 600, fontSize: 36, letterSpacing: 1, color: INK }}>
            Sold
          </span>
          <p style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 15, color: MUTED, fontStyle: "italic", margin: "6px 0 0" }}>
            Sales velocity &amp; reorder intelligence
          </p>
        </header>

        {/* Analytics summary */}
        {analytics.length > 0 && (
          <div style={{ ...card, marginBottom: 20 }}>
            <div style={{ padding: "14px 22px", borderBottom: `1px solid ${BORDER}` }}>
              <span style={{ ...label, margin: 0 }}>Product velocity &amp; coverage</span>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 600 }}>
                <thead>
                  <tr style={{ background: CREAM }}>
                    <th style={{ ...th, padding: "11px 22px", textAlign: "left" }}>Product</th>
                    <th style={{ ...th, padding: "11px 16px", textAlign: "right" }}>Sourcing</th>
                    <th style={{ ...th, padding: "11px 16px", textAlign: "right" }}>Sold</th>
                    <th style={{ ...th, padding: "11px 16px", textAlign: "right" }}>Remaining</th>
                    <th style={{ ...th, padding: "11px 16px", textAlign: "right" }}>Avg / Day</th>
                    <th style={{ ...th, padding: "11px 16px", textAlign: "right" }}>Days Left</th>
                    <th style={{ ...th, padding: "11px 16px", textAlign: "left" }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.map((a, i) => {
                    const urgent = a.remaining === 0 || (a.daysLeft !== null && a.daysLeft <= 7);
                    const warn = !urgent && a.daysLeft !== null && a.daysLeft <= 21;
                    return (
                      <tr key={a.productId} style={{ borderTop: `1px solid ${BORDER}`, background: i % 2 === 0 ? CARD : "#FDFAF6" }}>
                        <td style={{ padding: "12px 22px" }}>
                          <div style={{ fontWeight: 600 }}>{a.product?.name ?? a.productId}</div>
                          {a.product?.brand && <div style={{ fontSize: 10, color: GOLD, textTransform: "uppercase", letterSpacing: "0.06em" }}>{a.product.brand}</div>}
                        </td>
                        <td style={{ padding: "12px 16px", textAlign: "right", color: MUTED, fontWeight: 600 }}>
                          {a.sourcingUnits}
                        </td>
                        <td style={{ padding: "12px 16px", textAlign: "right", fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 18, fontWeight: 600, color: RED }}>
                          {a.totalUnits}
                        </td>
                        <td style={{ padding: "12px 16px", textAlign: "right", fontWeight: 700, color: a.remaining > 0 ? INK : RED }}>
                          {a.remaining}
                        </td>
                        <td style={{ padding: "12px 16px", textAlign: "right", color: MUTED, fontSize: 12 }}>
                          {a.avgDaily.toFixed(2)}
                        </td>
                        <td style={{ padding: "12px 16px", textAlign: "right", fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 18, fontWeight: 600, color: urgent ? RED : warn ? GOLD : GREEN }}>
                          {a.daysLeft === null ? "∞" : a.daysLeft}
                        </td>
                        <td style={{ padding: "12px 16px" }}>
                          {a.daysLeft === null ? (
                            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", padding: "3px 10px", borderRadius: 2, color: MUTED, background: "#F2EDE7", border: `1px solid ${BORDER}` }}>No Data</span>
                          ) : urgent ? (
                            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", padding: "3px 10px", borderRadius: 2, color: RED, background: "#FAEAEC", border: "1px solid #F0C0C8" }}>Reorder Now</span>
                          ) : warn ? (
                            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", padding: "3px 10px", borderRadius: 2, color: GOLD, background: "#F7F0E6", border: "1px solid #E2C98A" }}>Order Soon</span>
                          ) : (
                            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", padding: "3px 10px", borderRadius: 2, color: GREEN, background: "#E4F0E9", border: "1px solid #B8D9C4" }}>Covered</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Log demand form */}
        <div style={{ ...card, padding: "24px 28px", marginBottom: 20 }}>
          <div style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 20, fontWeight: 600, marginBottom: 20, color: INK }}>
            Log Sales Record
          </div>
          <form onSubmit={submit}>
            <div className="sc-form-grid" style={{ marginBottom: 16 }}>
              <div>
                <label style={label}>Product *</label>
                <select value={form.productId} onChange={e => setForm(f => ({ ...f, productId: e.target.value }))} style={sel} required>
                  <option value="">— select product —</option>
                  {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label style={label}>Platform</label>
                <select value={form.platformId} onChange={e => setForm(f => ({ ...f, platformId: e.target.value }))} style={sel}>
                  <option value="">— none / direct —</option>
                  {platforms.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label style={label}>Period Start *</label>
                <input type="date" value={form.periodStart} onChange={e => setForm(f => ({ ...f, periodStart: e.target.value }))} style={inp} required />
              </div>
              <div>
                <label style={label}>Period End *</label>
                <input type="date" value={form.periodEnd} onChange={e => setForm(f => ({ ...f, periodEnd: e.target.value }))} style={inp} required />
              </div>
              <div>
                <label style={label}>Units Sold *</label>
                <input type="number" min={0} value={form.unitsSold} onChange={e => setForm(f => ({ ...f, unitsSold: e.target.value }))} style={inp} required />
              </div>
              <div>
                <label style={label}>Revenue (optional)</label>
                <input type="number" min={0} step="0.01" value={form.revenue} onChange={e => setForm(f => ({ ...f, revenue: e.target.value }))} style={inp} placeholder="0.00" />
              </div>
            </div>
            <div style={{ marginBottom: 20 }}>
              <label style={label}>Notes</label>
              <input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} style={inp} placeholder="Optional note" />
            </div>
            <button type="submit" style={btnP} disabled={saving}>{saving ? "Saving…" : "Log Record"}</button>
          </form>
        </div>

        {/* Records log */}
        <div style={card}>
          <div style={{ padding: "14px 22px", borderBottom: `1px solid ${BORDER}`, display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <span style={{ ...label, margin: 0, flexShrink: 0 }}>Sales Records</span>
            <select value={filterProd} onChange={e => setFilterProd(e.target.value)} style={{ ...sel, width: "auto" }}>
              <option value="all">All products</option>
              {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <span style={{ marginLeft: "auto", fontSize: 10, color: MUTED }}>{displayed.length} records</span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 640 }}>
              <thead>
                <tr style={{ background: CREAM }}>
                  <th style={{ ...th, padding: "11px 22px", textAlign: "left" }}>Period</th>
                  <th style={{ ...th, padding: "11px 16px", textAlign: "left" }}>Product</th>
                  <th style={{ ...th, padding: "11px 16px", textAlign: "left" }}>Platform</th>
                  <th style={{ ...th, padding: "11px 16px", textAlign: "right" }}>Units</th>
                  <th style={{ ...th, padding: "11px 16px", textAlign: "right" }}>Revenue</th>
                  <th style={{ ...th, padding: "11px 16px", textAlign: "right" }}>Avg/Day</th>
                  <th style={{ padding: "11px 22px" }} />
                </tr>
              </thead>
              <tbody>
                {displayed.length === 0 ? (
                  <tr><td colSpan={7} style={{ padding: "40px 22px", textAlign: "center", color: MUTED }}>No sales records yet</td></tr>
                ) : displayed.map((r, i) => {
                  const days = daysBetween(r.periodStart, r.periodEnd);
                  const avgDay = (r.unitsSold / days).toFixed(2);
                  return (
                    <tr key={r.id} style={{ borderTop: `1px solid ${BORDER}`, background: i % 2 === 0 ? CARD : "#FDFAF6" }}>
                      <td style={{ padding: "11px 22px", color: MUTED, fontSize: 12 }}>
                        {r.periodStart} → {r.periodEnd}
                        <div style={{ fontSize: 10, color: MUTED }}>{days}d</div>
                      </td>
                      <td style={{ padding: "11px 16px", fontWeight: 600 }}>{prodName(r.productId)}</td>
                      <td style={{ padding: "11px 16px", color: MUTED, fontSize: 12 }}>{platName(r.platformId)}</td>
                      <td style={{ padding: "11px 16px", textAlign: "right", fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 18, fontWeight: 600 }}>
                        {r.unitsSold}
                      </td>
                      <td style={{ padding: "11px 16px", textAlign: "right", color: r.revenue ? GREEN : MUTED, fontSize: 13 }}>
                        {r.revenue != null ? `$${r.revenue.toLocaleString("en-US", { minimumFractionDigits: 2 })}` : "—"}
                      </td>
                      <td style={{ padding: "11px 16px", textAlign: "right", color: MUTED, fontSize: 12 }}>{avgDay}</td>
                      <td style={{ padding: "11px 22px" }}>
                        <button style={{ ...btnG, fontSize: 10, color: RED, borderColor: "#F0C0C8" }} onClick={() => del(r.id)}>Delete</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
