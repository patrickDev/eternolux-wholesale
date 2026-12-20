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

type Product = { id: string; name: string; brand?: string | null };
type Movement = { id: string; productId: string; type: string; quantity: number; note?: string | null; reference?: string | null; createdAt: number };
type Form = { productId: string; type: string; quantity: string; note: string; reference: string };

const TYPES = ["receive", "sell", "adjust", "return", "loss"];
const typeColor = (t: string) => ["receive", "return"].includes(t) ? GREEN : t === "adjust" ? GOLD : RED;
const emptyForm = (): Form => ({ productId: "", type: "receive", quantity: "", note: "", reference: "" });

export function InventoryManager() {
  const { getToken } = useAuth();
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;

  const [products, setProducts] = useState<Product[]>([]);
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [movements, setMovements] = useState<Movement[]>([]);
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
      const res = await fetch("/api/admin/sourcing/inventory", { headers: await headers() });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
      const d = await res.json();
      setProducts(d.products); setLevels(d.levels); setMovements(d.movements);
    } catch (e: any) {
      setToast({ msg: e.message ?? "Failed to load inventory", type: "error" });
    } finally { setLoading(false); }
  }, [headers]);

  useEffect(() => { load(); }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.productId || !form.quantity) return;
    setSaving(true);
    try {
      const qty = form.type === "sell" || form.type === "loss"
        ? -Math.abs(+form.quantity) : +form.quantity;
      const res = await fetch("/api/admin/sourcing/inventory", {
        method: "POST", headers: await headers(),
        body: JSON.stringify({ ...form, quantity: qty }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
      setForm(emptyForm()); load();
      setToast({ msg: "Movement recorded.", type: "success" });
    } catch (e: any) {
      setToast({ msg: e.message ?? "Failed to record movement", type: "error" });
    } finally { setSaving(false); }
  };

  const del = (id: string) => {
    setConfirmState({
      title: "Remove movement?",
      msg: "This movement record will be permanently deleted and stock levels will be recalculated.",
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/sourcing/inventory/${id}`, { method: "DELETE", headers: await headers() });
          if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
          load();
          setToast({ msg: "Movement deleted.", type: "success" });
        } catch (e: any) {
          setToast({ msg: e.message ?? "Failed to delete movement", type: "error" });
        }
      },
    });
  };

  const displayed = useMemo(() =>
    filterProd === "all" ? movements : movements.filter(m => m.productId === filterProd),
    [movements, filterProd]);

  const prodName = (id: string) => products.find(p => p.id === id)?.name ?? id;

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
            Inventory
          </span>
          <p style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 15, color: MUTED, fontStyle: "italic", margin: "6px 0 0" }}>
            Actual stock levels &amp; movement log
          </p>
        </header>

        {/* Stock levels */}
        <div style={{ ...card, marginBottom: 20 }}>
          <div style={{ padding: "14px 22px", borderBottom: `1px solid ${BORDER}` }}>
            <span style={{ ...label, margin: 0 }}>Current stock on hand</span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: CREAM }}>
                  <th style={{ ...th, padding: "11px 22px", textAlign: "left" }}>Product</th>
                  <th style={{ ...th, padding: "11px 16px", textAlign: "right" }}>On Hand</th>
                  <th style={{ ...th, padding: "11px 16px", textAlign: "left" }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {products.length === 0 ? (
                  <tr><td colSpan={3} style={{ padding: "40px 22px", textAlign: "center", color: MUTED, fontSize: 13 }}>No products yet</td></tr>
                ) : products.map((p, i) => {
                  const qty = levels[p.id] ?? 0;
                  return (
                    <tr key={p.id} style={{ borderTop: `1px solid ${BORDER}`, background: i % 2 === 0 ? CARD : "#FDFAF6" }}>
                      <td style={{ padding: "12px 22px" }}>
                        <div style={{ fontWeight: 600 }}>{p.name}</div>
                        {p.brand && <div style={{ fontSize: 10, color: GOLD, textTransform: "uppercase", letterSpacing: "0.06em" }}>{p.brand}</div>}
                      </td>
                      <td style={{ padding: "12px 16px", textAlign: "right", fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 22, fontWeight: 600, color: qty > 0 ? INK : RED }}>
                        {qty}
                      </td>
                      <td style={{ padding: "12px 16px" }}>
                        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", padding: "3px 10px", borderRadius: 2,
                          color: qty > 10 ? GREEN : qty > 0 ? GOLD : RED,
                          background: qty > 10 ? "#E4F0E9" : qty > 0 ? "#F7F0E6" : "#FAEAEC",
                          border: `1px solid ${qty > 10 ? "#B8D9C4" : qty > 0 ? "#E2C98A" : "#F0C0C8"}`,
                        }}>
                          {qty > 10 ? "In Stock" : qty > 0 ? "Low Stock" : "Out of Stock"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Add movement form */}
        <div style={{ ...card, padding: "24px 28px", marginBottom: 20 }}>
          <div style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 20, fontWeight: 600, marginBottom: 20, color: INK }}>
            Record Movement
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
                <label style={label}>Type *</label>
                <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))} style={sel}>
                  {TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                </select>
              </div>
              <div>
                <label style={label}>Quantity *</label>
                <input type="number" min={1} value={form.quantity} onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))} style={inp} required />
              </div>
              <div>
                <label style={label}>Reference (order #, proforma ID…)</label>
                <input value={form.reference} onChange={e => setForm(f => ({ ...f, reference: e.target.value }))} style={inp} placeholder="Optional" />
              </div>
            </div>
            <div style={{ marginBottom: 20 }}>
              <label style={label}>Note</label>
              <input value={form.note} onChange={e => setForm(f => ({ ...f, note: e.target.value }))} style={inp} placeholder="Optional note" />
            </div>
            <button type="submit" style={btnP} disabled={saving}>{saving ? "Saving…" : "Record Movement"}</button>
          </form>
        </div>

        {/* Movement log */}
        <div style={card}>
          <div style={{ padding: "14px 22px", borderBottom: `1px solid ${BORDER}`, display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <span style={{ ...label, margin: 0, flexShrink: 0 }}>Movement Log</span>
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
                  <th style={{ ...th, padding: "11px 22px", textAlign: "left" }}>Date</th>
                  <th style={{ ...th, padding: "11px 16px", textAlign: "left" }}>Product</th>
                  <th style={{ ...th, padding: "11px 16px", textAlign: "left" }}>Type</th>
                  <th style={{ ...th, padding: "11px 16px", textAlign: "right" }}>Qty</th>
                  <th style={{ ...th, padding: "11px 16px", textAlign: "left" }}>Note / Ref</th>
                  <th style={{ padding: "11px 22px" }} />
                </tr>
              </thead>
              <tbody>
                {displayed.length === 0 ? (
                  <tr><td colSpan={6} style={{ padding: "40px 22px", textAlign: "center", color: MUTED }}>No movements recorded yet</td></tr>
                ) : displayed.map((m, i) => (
                  <tr key={m.id} style={{ borderTop: `1px solid ${BORDER}`, background: i % 2 === 0 ? CARD : "#FDFAF6" }}>
                    <td style={{ padding: "11px 22px", color: MUTED, fontSize: 12 }}>
                      {new Date(m.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </td>
                    <td style={{ padding: "11px 16px", fontWeight: 600 }}>{prodName(m.productId)}</td>
                    <td style={{ padding: "11px 16px" }}>
                      <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", color: typeColor(m.type), textTransform: "uppercase" }}>
                        {m.type}
                      </span>
                    </td>
                    <td style={{ padding: "11px 16px", textAlign: "right", fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 18, fontWeight: 600, color: m.quantity >= 0 ? GREEN : RED }}>
                      {m.quantity >= 0 ? "+" : ""}{m.quantity}
                    </td>
                    <td style={{ padding: "11px 16px", color: MUTED, fontSize: 12 }}>
                      {[m.note, m.reference].filter(Boolean).join(" · ") || "—"}
                    </td>
                    <td style={{ padding: "11px 22px" }}>
                      <button style={{ ...btnG, fontSize: 10, color: RED, borderColor: "#F0C0C8" }} onClick={() => del(m.id)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
